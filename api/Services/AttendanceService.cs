using Microsoft.EntityFrameworkCore;
using skipn_t_API.models;

namespace skipn_t_API.Services
{
    public class AttendanceService
    {
        private readonly SkipntDBContext _db;
        public AttendanceService(SkipntDBContext db) => _db = db;

        private const int MinutosAntes = 15;     // se acepta llegar antes
        private const int ToleranciaMin = 10;    // hasta aquí es Presente
        private const int LimiteRetardoMin = 30; // después es Falta

        public async Task<(bool ok, string mensaje)> RegistrarAsync(int espId, string huellaDact)
        {
            var device = await _db.Devices.FindAsync(espId);
            if (device is null) return (false, "Dispositivo no registrado.");
            device.UltimaVezActivo = DateTime.UtcNow;

            var huella = await _db.FingerPrints.AsNoTracking()
                .FirstOrDefaultAsync(f => f.HuellaDact == huellaDact);
            if (huella is null) { await _db.SaveChangesAsync(); return (false, "Huella no reconocida."); }

            var tz = TimeZoneInfo.FindSystemTimeZoneById("America/Hermosillo");
            var ahora = TimeZoneInfo.ConvertTimeFromUtc(DateTime.UtcNow, tz);
            var hoy = DateOnly.FromDateTime(ahora);

            var clases = await _db.Classes.AsNoTracking()
                .Where(c => c.ESP_Dispositivo == espId && !c.Bloqueo && c.DiaSemana == ahora.DayOfWeek)
                .ToListAsync();

            var clase = clases.FirstOrDefault(c =>
                ahora.TimeOfDay >= c.HoraInicio.ToTimeSpan() - TimeSpan.FromMinutes(MinutosAntes) &&
                ahora.TimeOfDay <= c.HoraFinal.ToTimeSpan());
            if (clase is null) { await _db.SaveChangesAsync(); return (false, "No hay clase activa."); }

            if (await _db.Attendance.AnyAsync(a =>
                    a.NumControl == huella.NumControl && a.CodigoClase == clase.Clave && a.Fecha == hoy))
                return (false, "Asistencia ya registrada hoy.");

            var minutosTarde = (ahora.TimeOfDay - clase.HoraInicio.ToTimeSpan()).TotalMinutes;
            var estado = minutosTarde <= ToleranciaMin ? Estado.Presente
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