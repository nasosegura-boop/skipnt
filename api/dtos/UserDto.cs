using skipn_t_API.models;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace skipn_t_API.dtos
{

    public class NewUserDTO {
        [Required]
        public string Nombreusuario { get; set; } = string.Empty;
        [Required]
        public string Contrasena { get; set; } = string.Empty;
        [Required]
        public int? NumCont_Usuario { get; set; }
    }

    public class UpdateUser {
        public string Nombreusuario { get; set; } = string.Empty;
        public int? NumControl {  get; set; }
    }

    public class UserDto
    {
        public int Id { get; set; }
        public string NombreUsuario { get; set; } = string.Empty;
        public int? NumCont_Usuario { get; set; }
    }
}
