using skipn_t_API.models;
using System.ComponentModel.DataAnnotations;

namespace skipn_t_API.dtos
{
    public class RegistrarAsistenciaDto
    {
        [Required] 
        public int EspID { get; set; }
        [Required] 
        public string HuellaDact { get; set; } = string.Empty;
    }

    /// <summary>Datos para justificar la falta de un alumno en una clase.</summary>
    public sealed record JustifyAttendanceRequest
    {
        [Required, MaxLength(20)]
        public string CodigoClase { get; init; } = string.Empty;

        [Range(1, int.MaxValue)]
        public int NumControl { get; init; }

        [Required]
        public DateOnly Fecha { get; init; }

        [Required, MaxLength(500)]
        public string Motivo { get; init; } = string.Empty;
    }

    public class AttendanceDto
    {
        public int Id { get; set; }
        public int NumControl { get; set; }
        public string CodigoClase { get; set; } = string.Empty;
        public DateOnly Fecha { get; set; }
        public DateTime? HoraLlegada { get; set; }
        public Estado? EstadoAsistencia { get; set; }
        public string? MotivoJustificacion { get; set; }
    }
}
