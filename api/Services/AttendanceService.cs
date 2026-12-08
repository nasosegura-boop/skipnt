using Microsoft.EntityFrameworkCore;
using skipn_t_API.models;

namespace skipn_t_API.Services
{
    public class AttendanceService
    {
        private readonly SkipntDBContext _db;
        public AttendanceService(SkipntDBContext db) => _db = db;

        private const int MinutosAntes = 15;     // se acepta llegar antes
        private const int LimiteRetardoMin = 30; // después es Falta

        public async Task<bool> HayClaseActivaAsync(int espId)
        {
            var clase = await ObtenerClaseActivaAsync(espId, DateTime.UtcNow);
            return clase is not null;
        }

        public async Task<(bool ok, string mensaje)> RegistrarAsync(int espId, string huellaDact)
        {
            var device = await _db.Devices.FindAsync(espId);
            if (device is null) return (false, "Dispositivo no registrado.");
            device.UltimaVezActivo = DateTime.UtcNow;

            if (string.IsNullOrWhiteSpace(huellaDact) ||
                !huellaDact.StartsWith($"{espId}:", StringComparison.Ordinal))
                return (false, "La huella no pertenece a este dispositivo.");

            var huella = await _db.FingerPrints.AsNoTracking()
                .FirstOrDefaultAsync(f => f.HuellaDact == huellaDact);
            if (huella is null) { await _db.SaveChangesAsync(); return (false, "Huella no reconocida."); }

            var tz = TimeZoneInfo.FindSystemTimeZoneById("America/Hermosillo");
            var ahoraUtc = DateTime.UtcNow;
            var ahora = TimeZoneInfo.ConvertTimeFromUtc(ahoraUtc, tz);
            var hoy = DateOnly.FromDateTime(ahora);

            var clase = await ObtenerClaseActivaAsync(espId, ahoraUtc);
            if (clase is null) { await _db.SaveChangesAsync(); return (false, "No hay clase activa."); }

            if (!await _db.ClassEnrollments.AnyAsync(enrollment =>
                    enrollment.ClassKey == clase.Clave &&
                    enrollment.StudentNumControl == huella.NumControl))
                return (false, "El alumno no está asignado a esta clase.");

            if (await _db.Attendance.AnyAsync(a =>
                    a.NumControl == huella.NumControl && a.CodigoClase == clase.Clave && a.Fecha == hoy))
                return (false, "Asistencia ya registrada hoy.");

            var minutosTarde = (ahora.TimeOfDay - clase.HoraInicio.ToTimeSpan()).TotalMinutes;
            var estado = minutosTarde <= clase.ToleranciaLlegadaMin ? Estado.Presente
                       : minutosTarde <= LimiteRetardoMin ? Estado.Retardo
                       : Estado.Falta;

            _db.Attendance.Add(new Attendance
            {
                NumControl = huella.NumControl,
                CodigoClase = clase.Clave,
                Fecha = hoy,
                HoraLlegada = DateTime.UtcNow,
                EstadoAsistencia = estado
            });
            await _db.SaveChangesAsync();
            return (true, estado.ToString());
        }

        private async Task<Classes?> ObtenerClaseActivaAsync(int espId, DateTime ahoraUtc)
        {
            var zona = TimeZoneInfo.FindSystemTimeZoneById("America/Hermosillo");
            var ahora = TimeZoneInfo.ConvertTimeFromUtc(ahoraUtc, zona);

            var clases = await _db.Classes.AsNoTracking()
                .Where(clase =>
                    clase.ESP_Dispositivo == espId &&
                    !clase.Bloqueo &&
                    clase.DiaSemana == ahora.DayOfWeek)
                .ToListAsync();

            return clases.FirstOrDefault(clase =>
                ahora.TimeOfDay >= clase.HoraInicio.ToTimeSpan() - TimeSpan.FromMinutes(MinutosAntes) &&
                ahora.TimeOfDay <= clase.HoraFinal.ToTimeSpan());
        }

        public async Task<(bool ok, string mensaje)> EnrolarHuellaAsync(int numControl, string huellaDact)
        {
            if (!await _db.Persons.AnyAsync(p => p.NumControl == numControl))
                return (false, "La persona no existe.");
            if (await _db.FingerPrints.CountAsync(f => f.NumControl == numControl) >= 5)
                return (false, "La persona ya tiene el máximo de cinco huellas.");
            if (await _db.FingerPrints.AnyAsync(f => f.HuellaDact == huellaDact))
                return (false, "Ese slot ya está registrado.");

            _db.FingerPrints.Add(new FingerPrint { HuellaDact = huellaDact, NumControl = numControl });
            await _db.SaveChangesAsync();
            return (true, "Huella registrada.");
        }
    }
}