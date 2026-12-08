using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

public enum Roles
{
    Maestro = 1,
    Estudiante = 2,
    Admin = 3,

}

namespace skipn_t_API.models
{
    public class Persons
    {
        [Key]
        [DatabaseGenerated(DatabaseGeneratedOption.None)]
        public int NumControl { get; set; }
        public string Nombre { get; set; } = string.Empty;
        public string ApellidoP { get; set; } = string.Empty;
        public string ApellidoM { get; set; } = string.Empty;
        public Roles RolPersona { get; set; }

        public ICollection<FingerPrint> Huellas { get; set; } = new List<FingerPrint>();
        public ICollection<ClassEnrollment> Enrollments { get; set; } = new List<ClassEnrollment>();
    }
}
