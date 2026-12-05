using skipn_t_API.models;

using System.ComponentModel.DataAnnotations;

namespace skipn_t_API.dtos
{

    public class NewDeviceDto
    {
        [Required]
        public string MacAddress { get; set; } = string.Empty;
        public string Ubicacion { get; set; } = string.Empty;
        public Estados EstadoDispositivo { get; set; }
        [Required]
        [Range(1, int.MaxValue)]
        public int? EspID { get; set; }
    }

    public class UpdateDeviceDto
    {
        public string Ubicacion { get; set; } = string.Empty;
    }

    public class DeviceDto
    {
        public int EspID { get; set; }
        public string MacAddress { get; set; } = string.Empty;
        public string Ubicacion { get; set; } = string.Empty;
        public Estados EstadoDispositivo { get; set; }
        public DateTime UltimaVezActivo { get; set; }
    }
}
