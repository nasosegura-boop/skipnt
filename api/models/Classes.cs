using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace skipn_t_API.models
{
    public class Classes
    {
        [Key]
        [RegularExpression(@"^[A-Z]{3}-[0-9]{3}$")]
        public string Clave { get; set; } = string.Empty;
        public string Carrera { get; set; } = string.Empty;
        public string Nombre { get; set; } = string.Empty;
        public string Aula { get; set; } = string.Empty;
        public DayOfWeek DiaSemana { get; set; }
        public TimeOnly HoraInicio { get; set; }
        public TimeOnly HoraFinal { get; set; }
        [Range(0, 30)]
        public int ToleranciaLlegadaMin { get; set; } = 10;
        public bool Bloqueo { get; set; }
        public int ESP_Dispositivo { get; set; }
        [ForeignKey(nameof(ESP_Dispositivo))]
        public Device? Dispositivo_ESP { get; set; }
        public int Num_Docente { get; set; }
        [ForeignKey(nameof(Num_Docente))]
        public Persons? Docente { get; set; }
        public ICollection<ClassEnrollment> Enrollments { get; set; } = new List<ClassEnrollment>();

    }
}

