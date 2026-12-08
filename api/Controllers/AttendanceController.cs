using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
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

        /// <summary>Justifica una falta de un alumno inscrito en una clase del docente autenticado.</summary>
        [Authorize(Roles = "docente")]
        [HttpPost("justificar")]
        [ProducesResponseType<AttendanceDto>(StatusCodes.Status200OK)]
        [ProducesResponseType<AttendanceDto>(StatusCodes.Status201Created)]
        [ProducesResponseType(StatusCodes.Status400BadRequest)]
        [ProducesResponseType(StatusCodes.Status403Forbidden)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        [ProducesResponseType(StatusCodes.Status409Conflict)]
        public async Task<ActionResult<AttendanceDto>> Justificar(
            JustifyAttendanceRequest request,
            CancellationToken cancellationToken)
        {
            if (!int.TryParse(User.FindFirstValue("numControl"), out var teacherControl))
                return Forbid();

            var classItem = await _db.Classes.AsNoTracking()
                .FirstOrDefaultAsync(item => item.Clave == request.CodigoClase, cancellationToken);
            if (classItem is null) return NotFound("La clase no existe.");
            if (classItem.Num_Docente != teacherControl) return Forbid();

            var timezone = TimeZoneInfo.FindSystemTimeZoneById("America/Hermosillo");
            var today = DateOnly.FromDateTime(TimeZoneInfo.ConvertTimeFromUtc(DateTime.UtcNow, timezone));
            if (request.Fecha == default)
                return BadRequest("La fecha de la falta es obligatoria.");
            if (request.Fecha > today)
                return BadRequest("No se pueden justificar fechas futuras.");
            if (request.Fecha.DayOfWeek != classItem.DiaSemana)
                return BadRequest("La fecha seleccionada no corresponde al día programado de la clase.");
            if (string.IsNullOrWhiteSpace(request.Motivo))
                return BadRequest("El motivo de la justificación es obligatorio.");

            var student = await _db.Persons.AsNoTracking()
                .FirstOrDefaultAsync(person => person.NumControl == request.NumControl, cancellationToken);
            if (student is null) return NotFound("El alumno no existe.");
            if (student.RolPersona != Roles.Estudiante)
                return BadRequest("La persona seleccionada no es alumno.");

            var enrolled = await _db.ClassEnrollments.AnyAsync(enrollment =>
                enrollment.ClassKey == request.CodigoClase &&
                enrollment.StudentNumControl == request.NumControl,
                cancellationToken);
            if (!enrolled) return BadRequest("El alumno no está inscrito en esta clase.");

            var attendance = await _db.Attendance.FirstOrDefaultAsync(record =>
                record.NumControl == request.NumControl &&
                record.CodigoClase == request.CodigoClase &&
                record.Fecha == request.Fecha,
                cancellationToken);
            var created = attendance is null;
            if (attendance is null)
            {
                attendance = new Attendance
                {
                    NumControl = request.NumControl,
                    CodigoClase = request.CodigoClase,
                    Fecha = request.Fecha,
                    EstadoAsistencia = Estado.Justificada,
                    MotivoJustificacion = request.Motivo.Trim(),
                };
                _db.Attendance.Add(attendance);
            }
            else
            {
                if (attendance.EstadoAsistencia != Estado.Falta)
                    return Conflict("Solo se pueden justificar faltas existentes; no se modifican asistencias ni retardos.");

                attendance.EstadoAsistencia = Estado.Justificada;
                attendance.MotivoJustificacion = request.Motivo.Trim();
            }

            await _db.SaveChangesAsync(cancellationToken);
            var response = attendance.AttendancetoDto();
            return created
                ? CreatedAtAction(nameof(GetByClass), new { clave = request.CodigoClase, fecha = request.Fecha }, response)
                : Ok(response);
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
