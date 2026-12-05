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
    public class AttendanceDto
    {
        public int Id { get; set; }
        public int NumControl { get; set; }
        public string CodigoClase { get; set; } = string.Empty;
        public DateOnly Fecha { get; set; }
        public DateTime HoraLlegada { get; set; }
        public Estado? EstadoAsistencia { get; set; }
    }
}
