using skipn_t_API.dtos;
using skipn_t_API.models;

namespace skipn_t_API.dtos
{
    public static class DTOSConversor
    {
        public static UserDto UsrToDTO(this Users Usuario)
        {
            return new UserDto
            {
                Id = Usuario.Id,
                NumCont_Usuario = Usuario.NumCont_Usuario,
                NombreUsuario = Usuario.NombreUsuario
            };
        }
        public static ClassesDto ClassToDTO(this Classes Class)
        {
            return new ClassesDto
            {
                Clave = Class.Clave,
                Carrera = Class.Carrera,
                Aula = Class.Aula,
                Nombre = Class.Nombre,
                DiaSemana = Class.DiaSemana,
                HoraInicio = Class.HoraInicio,
                HoraFinal = Class.HoraFinal,
                ToleranciaLlegadaMin = Class.ToleranciaLlegadaMin,
                Bloqueo = Class.Bloqueo,
                ESP_Dispositivo = Class.ESP_Dispositivo,
                Num_Docente = Class.Num_Docente,
            };
        }
        public static DeviceDto DeviceToDTO(this Device Device)
        {
            return new DeviceDto
            {
                EspID = Device.EspID,
                EstadoDispositivo = Device.EstadoDispositivo,
                MacAddress = Device.MacAddress,
                Ubicacion = Device.Ubicacion,
                UltimaVezActivo = Device.UltimaVezActivo,

            };
        }
        public static FingerPrintDto FingerPrintToDTO(this FingerPrint FingerPrint)
        {
            return new FingerPrintDto
            {
                Id = FingerPrint.Id,
                HuellaDact = FingerPrint.HuellaDact,
                NumControl = FingerPrint.NumControl,
            };
        }

        public static AttendanceDto AttendancetoDto(this Attendance Atendance)
        {
            return new AttendanceDto
            {

                Id = Atendance.Id,
                NumControl = Atendance.NumControl,
                CodigoClase = Atendance.CodigoClase,
                Fecha = Atendance.Fecha,
                HoraLlegada = Atendance.HoraLlegada,
                EstadoAsistencia = Atendance.EstadoAsistencia,
                MotivoJustificacion = Atendance.MotivoJustificacion,

            };
        }

        public static PersonsDto PersonsToDto(this Persons Persons)
        {
            return new PersonsDto
            {
                NumControl = Persons.NumControl,
                Nombre = Persons.Nombre,
                ApellidoP = Persons.ApellidoP,
                ApellidoM = Persons.ApellidoM,
                RolPersona = Persons.RolPersona,
            };
        }

        public static List<UserDto> UserToDTOList(this IEnumerable<Users> Usuarios)
        {
            return Usuarios.Select(u => u.UsrToDTO()).ToList();
        }
        public static List<ClassesDto> ClassToDtoList(this IEnumerable<Classes> Classes)
        {
            return Classes.Select(u => u.ClassToDTO()).ToList();
        }
        public static List<DeviceDto> DevicesToDtoList(this IEnumerable<Device> Device)
        {
            return Device.Select(u => u.DeviceToDTO()).ToList();
        }
        public static List<PersonsDto> PersonsToDtoList(this IEnumerable<Persons> Persons)
        {
            return Persons.Select(u => u.PersonsToDto()).ToList();
        }
        public static List<FingerPrintDto> FingerPrintToDtoList(this IEnumerable<FingerPrint> FingerPrint)
        {
            return FingerPrint.Select(u => u.FingerPrintToDTO()).ToList();
        }
        public static List<AttendanceDto> AttendanceToDtoList(this IEnumerable<Attendance> Attendance)
        {
            return Attendance.Select(u => u.AttendancetoDto()).ToList();
        }
    }
}
