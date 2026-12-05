using skipn_t_API.models;

namespace skipn_t_API.dtos
{
    public class NewPersonsDto
    {
        public int NumControl { get; set; }
        public string Nombre { get; set; } = string.Empty;
        public string ApellidoP { get; set; } = string.Empty;
        public string ApellidoM { get; set; } = string.Empty;
        public Roles? RolPersona { get; set; }
    }

    public class PersonsDto 
    {
        public int NumControl { get; set; }
        public string Nombre { get; set; } = string.Empty;
        public string ApellidoP { get; set; } = string.Empty;
        public string ApellidoM { get; set; } = string.Empty;
        public Roles? RolPersona { get; set; }
    }
}
