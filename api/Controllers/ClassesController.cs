using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using skipn_t_API.dtos;
using skipn_t_API.models;

namespace skipn_t_API.Controllers
{
    [ApiController]
    [Route("api/v1/[controller]")]
    public class ClassesController : ControllerBase
    {
        private readonly SkipntDBContext _db;
        public ClassesController(SkipntDBContext db) => _db = db;

        [HttpGet]
        public async Task<ActionResult<List<ClassesDto>>> GetAll()
            => Ok((await _db.Classes.AsNoTracking().ToListAsync()).ClassToDtoList());

        [HttpGet("{clave}")]
        public async Task<ActionResult<ClassesDto>> GetById(string clave)
        {
            var c = await _db.Classes.AsNoTracking().FirstOrDefaultAsync(x => x.Clave == clave);
            return c is null ? NotFound() : Ok(c.ClassToDTO());
        }

        [HttpPost]
        public async Task<ActionResult<ClassesDto>> Create(NewClassDto dto)
        {
            if (await _db.Classes.AnyAsync(x => x.Clave == dto.Clave))
                return Conflict("Ya existe una clase con esa clave.");
            if (!await _db.Devices.AnyAsync(d => d.EspID == dto.ESP_Dispositivo))
                return BadRequest("El dispositivo ESP no existe.");
            if (!await _db.Persons.AnyAsync(p => p.NumControl == dto.Num_Docente))
                return BadRequest("El docente no existe.");

            var c = new Classes
            {
                Clave = dto.Clave,
                Carrera = dto.Carrera,
                Nombre = dto.Nombre,
                Aula = dto.Aula,
                DiaSemana = dto.DiaSemana,
                HoraInicio = dto.HoraInicio,
                HoraFinal = dto.HoraFinal,
                Bloqueo = dto.Bloqueo,
                ESP_Dispositivo = dto.ESP_Dispositivo,
                Num_Docente = dto.Num_Docente
            };
            _db.Classes.Add(c);
            await _db.SaveChangesAsync();
            return CreatedAtAction(nameof(GetById), new { clave = c.Clave }, c.ClassToDTO());
        }

        [HttpPut("{clave}")]
        public async Task<IActionResult> Update(string clave, UpdateClassDto dto)
        {
            var c = await _db.Classes.FindAsync(clave);
            if (c is null) return NotFound();
            if (!await _db.Persons.AnyAsync(p => p.NumControl == dto.Num_Docente))
                return BadRequest("El docente no existe.");

            c.Carrera = dto.Carrera;
            c.Aula = dto.Aula;
            c.DiaSemana = dto.DiaSemana;
            c.HoraInicio = dto.HoraInicio;
            c.HoraFinal = dto.HoraFinal;
            c.Bloqueo = dto.Bloqueo;
            c.Num_Docente = dto.Num_Docente;
            await _db.SaveChangesAsync();
            return NoContent();
        }

        [HttpDelete("{clave}")]
        public async Task<IActionResult> Delete(string clave)
        {
            var c = await _db.Classes.FindAsync(clave);
            if (c is null) return NotFound();
            _db.Classes.Remove(c);
            await _db.SaveChangesAsync();
            return NoContent();
        }
    }
}