using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using skipn_t_API.dtos;
using skipn_t_API.models;
using skipn_t_API.Services;
using System.Text.Json;

namespace skipn_t_API.Controllers
{


    [ApiController]
    [Route("api/v1/[controller]")]
    public class FingerPrintsController : ControllerBase
    {
        private readonly SkipntDBContext _db;
        private readonly MqttBrokerService _mqtt;
        public FingerPrintsController(SkipntDBContext db, MqttBrokerService mqtt)
        {
            _db = db;
            _mqtt = mqtt;
        }



        [HttpGet("persona/{numControl:int}")]
        public async Task<ActionResult<List<FingerPrintDto>>> GetByPerson(int numControl)
            => Ok((await _db.FingerPrints.AsNoTracking()
                .Where(f => f.NumControl == numControl).ToListAsync()).FingerPrintToDtoList());

        [HttpPost("enrolar/{espId:int}/{numControl:int}")]
        [ProducesResponseType(StatusCodes.Status202Accepted)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        [ProducesResponseType(StatusCodes.Status409Conflict)]
        public async Task<IActionResult> Enrolar(int espId, int numControl, CancellationToken ct)
        {
            if (!await _db.Persons.AnyAsync(p => p.NumControl == numControl, ct))
                return NotFound("La persona no existe.");
            if (!await _db.Devices.AnyAsync(d => d.EspID == espId, ct))
                return NotFound("El dispositivo no existe.");
            if (await _db.FingerPrints.CountAsync(f => f.NumControl == numControl, ct) >= 5)
                return Conflict("La persona ya tiene el máximo de cinco huellas.");

            var cmd = JsonSerializer.Serialize(new { accion = "enrolar", numControl });
            await _mqtt.EnviarComandoAsync(espId, cmd, ct);
            return Accepted(new { mensaje = "Solicitud de enrolamiento enviada al ESP32." });
        }

        [HttpGet("{id:int}")]
        public async Task<ActionResult<FingerPrintDto>> GetById(int id)
        {
            var f = await _db.FingerPrints.AsNoTracking().FirstOrDefaultAsync(x => x.Id == id);
            return f is null ? NotFound() : Ok(f.FingerPrintToDTO());
        }

        [HttpPost]
        public async Task<ActionResult<FingerPrintDto>> Create(NewFingerPrintDto dto)
        {
            if (!await _db.Persons.AnyAsync(p => p.NumControl == dto.NumControl))
                return NotFound("La persona no existe.");
            if (await _db.FingerPrints.AnyAsync(f => f.HuellaDact == dto.HuellaDact))
                return Conflict("Esa huella ya está registrada.");

            var f = new FingerPrint { HuellaDact = dto.HuellaDact, NumControl = dto.NumControl };
            _db.FingerPrints.Add(f);
            await _db.SaveChangesAsync();
            return CreatedAtAction(nameof(GetById), new { id = f.Id }, f.FingerPrintToDTO());
        }



        [HttpPut("{id:int}")]
        public async Task<IActionResult> Update(int id, UpdateFingerPrintDto dto)
        {
            var f = await _db.FingerPrints.FindAsync(id);
            if (f is null) return NotFound();
            f.HuellaDact = dto.HuellaDact;
            await _db.SaveChangesAsync();
            return NoContent();
        }

        [HttpDelete("{id:int}")]
        public async Task<IActionResult> Delete(int id)
        {
            var f = await _db.FingerPrints.FindAsync(id);
            if (f is null) return NotFound();
            _db.FingerPrints.Remove(f);
            await _db.SaveChangesAsync();
            return NoContent();
        }
    }
}