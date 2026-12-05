using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using skipn_t_API.dtos;
using skipn_t_API.models;

namespace skipn_t_API.Controllers
{
    [ApiController]
    [Route("api/v1/[controller]")]
    public class PersonsController : ControllerBase
    {
        private readonly SkipntDBContext _db;
        public PersonsController(SkipntDBContext db) => _db = db;

        [HttpGet]
        public async Task<ActionResult<List<PersonsDto>>> GetAll()
            => Ok((await _db.Persons.AsNoTracking().ToListAsync()).PersonsToDtoList());

        [HttpGet("{numControl:int}")]
        public async Task<ActionResult<PersonsDto>> GetById(int numControl)
        {
            var p = await _db.Persons.AsNoTracking().FirstOrDefaultAsync(x => x.NumControl == numControl);
            return p is null ? NotFound() : Ok(p.PersonsToDto());
        }

        [HttpPost]
        public async Task<ActionResult<PersonsDto>> Create(NewPersonsDto dto)
        {
            if (dto.RolPersona is null) return BadRequest("El rol es obligatorio.");
            if (await _db.Persons.AnyAsync(x => x.NumControl == dto.NumControl))
                return Conflict("Ya existe una persona con ese número de control.");

            var p = new Persons
            {
                NumControl = dto.NumControl,
                Nombre = dto.Nombre,
                ApellidoP = dto.ApellidoP,
                ApellidoM = dto.ApellidoM,
                RolPersona = dto.RolPersona.Value
            };
            _db.Persons.Add(p);
            await _db.SaveChangesAsync();
            return CreatedAtAction(nameof(GetById), new { numControl = p.NumControl }, p.PersonsToDto());
        }

        [HttpPut("{numControl:int}")]
        public async Task<IActionResult> Update(int numControl, NewPersonsDto dto)
        {
            if (dto.RolPersona is null) return BadRequest("El rol es obligatorio.");
            var p = await _db.Persons.FindAsync(numControl);
            if (p is null) return NotFound();

            p.Nombre = dto.Nombre;
            p.ApellidoP = dto.ApellidoP;
            p.ApellidoM = dto.ApellidoM;
            p.RolPersona = dto.RolPersona.Value;
            await _db.SaveChangesAsync();
            return NoContent();
        }

        [HttpDelete("{numControl:int}")]
        public async Task<IActionResult> Delete(int numControl)
        {
            var p = await _db.Persons.FindAsync(numControl);
            if (p is null) return NotFound();
            _db.Persons.Remove(p);
            await _db.SaveChangesAsync();
            return NoContent();
        }
    }
}