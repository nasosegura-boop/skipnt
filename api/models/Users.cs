using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace skipn_t_API.models
{
    public class Users
    {
        [Key]
        public int Id { get; set; }
        public string NombreUsuario { get; set; } = string.Empty;
        public string Contrasena { get; set; } = string.Empty;
        public int? NumCont_Usuario { get; set; }
        [ForeignKey(nameof(NumCont_Usuario))]
        public Persons? Usuario { get; set; }

    }
}
