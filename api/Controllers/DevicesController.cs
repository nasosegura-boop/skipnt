using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using skipn_t_API.dtos;
using skipn_t_API.models;

namespace skipn_t_API.Controllers
{
    [ApiController]
    [Route("api/v1/[controller]")]
    public class DevicesController : ControllerBase
    {
        private readonly SkipntDBContext _db;
        public DevicesController(SkipntDBContext db) => _db = db;

        [HttpGet]
        public async Task<ActionResult<List<DeviceDto>>> GetAll(CancellationToken cancellationToken)
        {
            var devices = await _db.Devices.AsNoTracking().ToListAsync(cancellationToken);
            return Ok(devices.Select(ToCurrentDto).ToList());
        }

        [HttpGet("{id:int}")]
        public async Task<ActionResult<DeviceDto>> GetById(int id)
        {
            var d = await _db.Devices.AsNoTracking().FirstOrDefaultAsync(x => x.EspID == id);
            return d is null ? NotFound() : Ok(ToCurrentDto(d));
        }

        [HttpPost]
        public async Task<ActionResult<DeviceDto>> Create(NewDeviceDto dto)
        {
            if (await _db.Devices.AnyAsync(x => x.EspID == dto.EspID || x.MacAddress == dto.MacAddress))
                return Conflict("Ya existe un dispositivo con ese ID o esa MAC.");


            var d = new Device
            {
                EspID = dto.EspID!.Value,
                MacAddress = dto.MacAddress,
                Ubicacion = dto.Ubicacion,
                EstadoDispositivo = dto.EstadoDispositivo,
                UltimaVezActivo = DateTime.UtcNow
            };
            _db.Devices.Add(d);
            await _db.SaveChangesAsync();
            return CreatedAtAction(nameof(GetById), new { id = d.EspID }, d.DeviceToDTO());
        }

        [HttpPut("{id:int}")]
        public async Task<IActionResult> Update(int id, UpdateDeviceDto dto)
        {
            var d = await _db.Devices.FindAsync(id);
            if (d is null) return NotFound();
            d.Ubicacion = dto.Ubicacion;
            await _db.SaveChangesAsync();
            return NoContent();
        }

        [HttpPost("{id:int}/heartbeat")]
        public async Task<IActionResult> Heartbeat(int id)
        {
            var d = await _db.Devices.FindAsync(id);
            if (d is null) return NotFound();
            d.UltimaVezActivo = DateTime.UtcNow;
            await _db.SaveChangesAsync();
            return NoContent();
        }

        [HttpDelete("{id:int}")]
        public async Task<IActionResult> Delete(int id)
        {
            var d = await _db.Devices.FindAsync(id);
            if (d is null) return NotFound();
            _db.Devices.Remove(d);
            await _db.SaveChangesAsync();
            return NoContent();
        }

        private static DeviceDto ToCurrentDto(Device device)
        {
            var dto = device.DeviceToDTO();
            if (DateTime.UtcNow - dto.UltimaVezActivo > TimeSpan.FromSeconds(5))
                dto.EstadoDispositivo = Estados.Apagado;
            return dto;
        }
    }
}