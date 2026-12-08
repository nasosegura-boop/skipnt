using System.Security.Claims;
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
        private static readonly (string Nombre, string ApellidoP, string ApellidoM)[] DemoStudents =
        [
            ("Alumno Demo 01", "Matemáticas", "ASA-123"),
            ("Alumno Demo 02", "Matemáticas", "ASA-123"),
            ("Alumno Demo 03", "Matemáticas", "ASA-123"),
            ("Alumno Demo 04", "Matemáticas", "ASA-123"),
            ("Alumno Demo 05", "Matemáticas", "ASA-123"),
            ("Alumno Demo 06", "Matemáticas", "ASA-123"),
            ("Alumno Demo 07", "Matemáticas", "ASA-123"),
            ("Alumno Demo 08", "Matemáticas", "ASA-123"),
            ("Alumno Demo 09", "Matemáticas", "ASA-123"),
            ("Alumno Demo 10", "Matemáticas", "ASA-123"),
        ];

        private readonly SkipntDBContext _db;
        public ClassesController(SkipntDBContext db) => _db = db;

        [HttpGet]
        public async Task<ActionResult<List<ClassesDto>>> GetAll()
        {
            if (User.IsInRole("admin"))
                return Ok((await _db.Classes.AsNoTracking().ToListAsync()).ClassToDtoList());
            if (!TryGetTeacherControl(out var numControl))
                return Forbid();

            var classes = await _db.Classes.AsNoTracking()
                .Where(item => item.Num_Docente == numControl)
                .ToListAsync();
            return Ok(classes.ClassToDtoList());
        }

        [HttpGet("{clave}")]
        public async Task<ActionResult<ClassesDto>> GetById(string clave)
        {
            var c = await _db.Classes.AsNoTracking().FirstOrDefaultAsync(x => x.Clave == clave);
            if (c is null) return NotFound();
            if (!User.IsInRole("admin") && (!TryGetTeacherControl(out var numControl) || c.Num_Docente != numControl))
                return Forbid();
            return Ok(c.ClassToDTO());
        }

        [HttpGet("{clave}/students")]
        public async Task<ActionResult<List<PersonsDto>>> GetStudents(string clave)
        {
            var c = await _db.Classes.AsNoTracking().FirstOrDefaultAsync(item => item.Clave == clave);
            if (c is null) return NotFound();
            if (!CanViewRoster(c)) return Forbid();

            var students = await _db.ClassEnrollments.AsNoTracking()
                .Where(enrollment => enrollment.ClassKey == clave)
                .Select(enrollment => enrollment.Student!)
                .OrderBy(student => student.ApellidoP)
                .ThenBy(student => student.Nombre)
                .ToListAsync();
            return Ok(students.PersonsToDtoList());
        }

        [HttpGet("{clave}/students/available")]
        public async Task<ActionResult<List<PersonsDto>>> GetAvailableStudents(string clave)
        {
            if (!User.IsInRole("admin")) return Forbid();
            if (!await _db.Classes.AnyAsync(item => item.Clave == clave)) return NotFound();

            var students = await _db.Persons.AsNoTracking()
                .Where(person => person.RolPersona == Roles.Estudiante &&
                    !_db.ClassEnrollments.Any(enrollment =>
                        enrollment.ClassKey == clave &&
                        enrollment.StudentNumControl == person.NumControl))
                .OrderBy(person => person.ApellidoP)
                .ThenBy(person => person.Nombre)
                .ToListAsync();
            return Ok(students.PersonsToDtoList());
        }

        [HttpPost("{clave}/students/{numControl:int}")]
        public async Task<IActionResult> AssignStudent(string clave, int numControl)
        {
            if (!User.IsInRole("admin")) return Forbid();
            if (!await _db.Classes.AnyAsync(item => item.Clave == clave)) return NotFound("La clase no existe.");

            var student = await _db.Persons.FirstOrDefaultAsync(person => person.NumControl == numControl);
            if (student is null) return NotFound("El alumno no existe.");
            if (student.RolPersona != Roles.Estudiante) return BadRequest("La persona seleccionada no es alumno.");
            if (await _db.ClassEnrollments.AnyAsync(enrollment =>
                    enrollment.ClassKey == clave && enrollment.StudentNumControl == numControl))
                return Conflict("El alumno ya está asignado a esta clase.");

            _db.ClassEnrollments.Add(new ClassEnrollment { ClassKey = clave, StudentNumControl = numControl });
            await _db.SaveChangesAsync();
            return NoContent();
        }

        [HttpDelete("{clave}/students/{numControl:int}")]
        public async Task<IActionResult> RemoveStudent(string clave, int numControl)
        {
            if (!User.IsInRole("admin")) return Forbid();

            var enrollment = await _db.ClassEnrollments.FindAsync(clave, numControl);
            if (enrollment is null) return NotFound();
            _db.ClassEnrollments.Remove(enrollment);
            await _db.SaveChangesAsync();
            return NoContent();
        }

        [HttpPost("{clave}/demo-students")]
        public async Task<ActionResult<List<PersonsDto>>> SeedDemoStudents(string clave)
        {
            if (!User.IsInRole("admin")) return Forbid();
            if (clave != "ASA-123") return BadRequest("Los alumnos de prueba solo se cargan en ASA-123.");
            if (!await _db.Classes.AnyAsync(item => item.Clave == clave)) return NotFound("La clase no existe.");

            var usedControls = await _db.Persons.AsNoTracking()
                .Where(person => person.NumControl >= 23330000 && person.NumControl <= 23339999)
                .Select(person => person.NumControl)
                .ToHashSetAsync();

            foreach (var sample in DemoStudents)
            {
                var student = await _db.Persons.FirstOrDefaultAsync(person =>
                    person.RolPersona == Roles.Estudiante &&
                    person.Nombre == sample.Nombre &&
                    person.ApellidoP == sample.ApellidoP &&
                    person.ApellidoM == sample.ApellidoM);

                if (student is null)
                {
                    var numControl = NextDemoControl(usedControls);
                    student = new Persons
                    {
                        NumControl = numControl,
                        Nombre = sample.Nombre,
                        ApellidoP = sample.ApellidoP,
                        ApellidoM = sample.ApellidoM,
                        RolPersona = Roles.Estudiante
                    };
                    _db.Persons.Add(student);
                }

                if (!await _db.ClassEnrollments.AnyAsync(enrollment =>
                        enrollment.ClassKey == clave && enrollment.StudentNumControl == student.NumControl))
                    _db.ClassEnrollments.Add(new ClassEnrollment
                    {
                        ClassKey = clave,
                        StudentNumControl = student.NumControl
                    });
            }

            await _db.SaveChangesAsync();
            var roster = await _db.ClassEnrollments.AsNoTracking()
                .Where(enrollment => enrollment.ClassKey == clave)
                .Select(enrollment => enrollment.Student!)
                .OrderBy(student => student.ApellidoP)
                .ThenBy(student => student.Nombre)
                .ToListAsync();
            return Ok(roster.PersonsToDtoList());
        }

        [HttpPost]
        public async Task<ActionResult<ClassesDto>> Create(NewClassDto dto)
        {
            if (!User.IsInRole("admin")) return Forbid();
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
                ToleranciaLlegadaMin = dto.ToleranciaLlegadaMin,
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

            if (User.IsInRole("docente"))
            {
                if (!TryGetTeacherControl(out var numControl) || c.Num_Docente != numControl)
                    return Forbid();

                c.ToleranciaLlegadaMin = dto.ToleranciaLlegadaMin;
                await _db.SaveChangesAsync();
                return NoContent();
            }
            if (!User.IsInRole("admin")) return Forbid();
            if (!await _db.Persons.AnyAsync(p => p.NumControl == dto.Num_Docente))
                return BadRequest("El docente no existe.");

            c.Carrera = dto.Carrera;
            c.Aula = dto.Aula;
            c.DiaSemana = dto.DiaSemana;
            c.HoraInicio = dto.HoraInicio;
            c.HoraFinal = dto.HoraFinal;
            c.ToleranciaLlegadaMin = dto.ToleranciaLlegadaMin;
            c.Bloqueo = dto.Bloqueo;
            c.Num_Docente = dto.Num_Docente;
            await _db.SaveChangesAsync();
            return NoContent();
        }

        [HttpDelete("{clave}")]
        public async Task<IActionResult> Delete(string clave)
        {
            if (!User.IsInRole("admin")) return Forbid();
            var c = await _db.Classes.FindAsync(clave);
            if (c is null) return NotFound();
            _db.Classes.Remove(c);
            await _db.SaveChangesAsync();
            return NoContent();
        }

        private bool TryGetTeacherControl(out int numControl)
        {
            numControl = default;
            return User.IsInRole("docente") &&
                int.TryParse(User.FindFirstValue("numControl"), out numControl);
        }

        private bool CanViewRoster(Classes classItem)
            => User.IsInRole("admin") ||
                (TryGetTeacherControl(out var numControl) && classItem.Num_Docente == numControl);

        private static int NextDemoControl(HashSet<int> usedControls)
        {
            for (var numControl = 23339001; numControl <= 23339999; numControl++)
                if (usedControls.Add(numControl))
                    return numControl;
            throw new InvalidOperationException("No quedan números de control disponibles en el rango de prueba 2333xxxx.");
        }
    }
}