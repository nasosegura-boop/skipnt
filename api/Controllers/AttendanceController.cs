using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using skipn_t_API.dtos;
using skipn_t_API.models;
using skipn_t_API.Services;

namespace skipn_t_API.Controllers
{
    [ApiController]
    [Route("api/v1/[controller]")]
    public class AttendanceController : ControllerBase
    {
        private readonly AttendanceService _service;
        private readonly SkipntDBContext _db;
        public AttendanceController(SkipntDBContext db, AttendanceService service)
        { _db = db; _service = service; }

        [HttpPost("registrar")]
        public async Task<IActionResult> Registrar(RegistrarAsistenciaDto dto)
        {
            var (ok, mensaje) = await _service.RegistrarAsync(dto.EspID, dto.HuellaDact);
            return ok ? Ok(new { estado = mensaje }) : BadRequest(mensaje);
        }

        [HttpGet]
        public async Task<ActionResult<List<AttendanceDto>>> GetRecent([FromQuery] DateOnly? fecha, CancellationToken cancellationToken)
        {
            var query = _db.Attendance.AsNoTracking();
            if (fecha is not null) query = query.Where(a => a.Fecha == fecha);
            var records = await query.OrderByDescending(a => a.HoraLlegada)
                .Take(100)
                .ToListAsync(cancellationToken);
            return Ok(records.AttendanceToDtoList());
        }

        [HttpGet("persona/{numControl:int}")]
        public async Task<ActionResult<List<AttendanceDto>>> GetByPerson(int numControl)
            => Ok((await _db.Attendance.AsNoTracking()
                .Where(a => a.NumControl == numControl)
                .OrderByDescending(a => a.HoraLlegada).ToListAsync()).AttendanceToDtoList());

        [HttpGet("clase/{clave}")]
        public async Task<ActionResult<List<AttendanceDto>>> GetByClass(string clave, [FromQuery] DateOnly? fecha)
        {
            var q = _db.Attendance.AsNoTracking().Where(a => a.CodigoClase == clave);
            if (fecha is not null) q = q.Where(a => a.Fecha == fecha);
            return Ok((await q.OrderBy(a => a.HoraLlegada).ToListAsync()).AttendanceToDtoList());
        }
    }
}
