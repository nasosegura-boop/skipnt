using skipn_t_API.models;
using System.ComponentModel.DataAnnotations;

namespace skipn_t_API.dtos
{
    public class NewClassDto
    {
        [Required]
        [RegularExpression(@"^[A-Z]{3}-[0-9]{3}$",
            ErrorMessage = "Clave de la Materia no concuerda con el Formato AAA-000")]
        public string Clave { get; set; } = string.Empty;
        [Required]
        public string Carrera { get; set; } = string.Empty;
        [Required]
        public string Nombre { get; set; } = string.Empty;
        public string Aula { get; set; } = string.Empty;
        [Required]
        public DayOfWeek DiaSemana { get; set; }
        [Required]
        public TimeOnly HoraInicio { get; set; }
        [Required]
        public TimeOnly HoraFinal { get; set; }
        [Range(0, 30)]
        public int ToleranciaLlegadaMin { get; set; } = 10;
        public bool Bloqueo { get; set; }
        public int ESP_Dispositivo { get; set; }
        [Required]
        public int Num_Docente { get; set; }
    }

    public class UpdateClassDto
    {
        public string Carrera { get; set; } = string.Empty;
        public string Aula { get; set; } = string.Empty;
        public DayOfWeek DiaSemana { get; set; }
        public TimeOnly HoraInicio { get; set; }
        public TimeOnly HoraFinal { get; set; }
        [Range(0, 30)]
        public int ToleranciaLlegadaMin { get; set; } = 10;
        public bool Bloqueo { get; set; }
        public int Num_Docente { get; set; }
    }

    public class ClassesDto
    {
        public string Clave { get; set; } = string.Empty;
        public string Carrera { get; set; } = string.Empty;
        public string Nombre { get; set; } = string.Empty;
        public string Aula { get; set; } = string.Empty;
        public DayOfWeek DiaSemana { get; set; }
        public TimeOnly HoraInicio { get; set; }
        public TimeOnly HoraFinal { get; set; }
        public int ToleranciaLlegadaMin { get; set; }
        public bool Bloqueo { get; set; }
        public int ESP_Dispositivo { get; set; }
        public int Num_Docente { get; set; }
    }
}