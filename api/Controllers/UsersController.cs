using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using skipn_t_API.dtos;
using skipn_t_API.models;

namespace skipn_t_API.Controllers
{
    [ApiController]
    [Route("api/v1/[controller]")]
    public class UsersController : ControllerBase
    {
        private readonly SkipntDBContext _db;
        private readonly PasswordHasher<Users> _hasher = new();
        public UsersController(SkipntDBContext db) => _db = db;

        [HttpGet]
        public async Task<ActionResult<List<UserDto>>> GetAll()
            => Ok((await _db.Users.AsNoTracking().ToListAsync()).UserToDTOList());

        [HttpGet("{id:int}")]
        public async Task<ActionResult<UserDto>> GetById(int id)
        {
            var u = await _db.Users.AsNoTracking().FirstOrDefaultAsync(x => x.Id == id);
            return u is null ? NotFound() : Ok(u.UsrToDTO());
        }

        [HttpPost]
        public async Task<ActionResult<UserDto>> Create(NewUserDTO dto)
        {
            if (await _db.Users.AnyAsync(x => x.NombreUsuario == dto.Nombreusuario))
                return Conflict("Ese nombre de usuario ya existe.");
            if (!await _db.Persons.AnyAsync(p => p.NumControl == dto.NumCont_Usuario))
                return BadRequest("La persona asociada no existe.");

            var u = new Users { NombreUsuario = dto.Nombreusuario, NumCont_Usuario = dto.NumCont_Usuario };
            u.Contrasena = _hasher.HashPassword(u, dto.Contrasena);
            _db.Users.Add(u);
            await _db.SaveChangesAsync();
            return CreatedAtAction(nameof(GetById), new { id = u.Id }, u.UsrToDTO());
        }

        [HttpPut("{id:int}")]
        public async Task<IActionResult> Update(int id, UpdateUser dto)
        {
            var u = await _db.Users.FindAsync(id);
            if (u is null) return NotFound();
            if (dto.NumControl is not null &&
                !await _db.Persons.AnyAsync(p => p.NumControl == dto.NumControl))
                return BadRequest("La persona asociada no existe.");

            u.NombreUsuario = dto.Nombreusuario;
            u.NumCont_Usuario = dto.NumControl;
            await _db.SaveChangesAsync();
            return NoContent();
        }

        [HttpDelete("{id:int}")]
        public async Task<IActionResult> Delete(int id)
        {
            var u = await _db.Users.FindAsync(id);
            if (u is null) return NotFound();
            _db.Users.Remove(u);
            await _db.SaveChangesAsync();
            return NoContent();
        }
    }
}