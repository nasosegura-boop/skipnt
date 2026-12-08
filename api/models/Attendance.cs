using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

public enum Estado { Presente, Retardo, Falta, Justificada }

namespace skipn_t_API.models
{
    public class Attendance
    {
        [Key]
        public int Id { get; set; }
        public DateTime? HoraLlegada { get; set; }
        public DateOnly Fecha { get; set; }
        public Estado? EstadoAsistencia { get; set; }
        [MaxLength(500)]
        public string? MotivoJustificacion { get; set; }
        public int NumControl { get; set; }
        [ForeignKey(nameof(NumControl))]
        public Persons? Persona { get; set; }
        public string CodigoClase { get; set; } = string.Empty;
        [ForeignKey(nameof(CodigoClase))]
        public Classes? Materia { get; set; }
    }
}
