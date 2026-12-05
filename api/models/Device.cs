using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;
public enum Estados
{
    Apagado = 0, 
    Activo = 1
}
namespace skipn_t_API.models
{
    public class Device
    {
        [Key]
        [DatabaseGenerated(DatabaseGeneratedOption.None)]
        public int EspID { get; set; }
        public string MacAddress { get; set; } = string.Empty;
        public string Ubicacion { get; set; } = string.Empty;
        public DateTime UltimaVezActivo { get; set; } = DateTime.Now;
        public Estados EstadoDispositivo { get; set; }
    }
}




