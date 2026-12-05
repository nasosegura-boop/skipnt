using skipn_t_API.models;
using System.ComponentModel.DataAnnotations.Schema;

namespace skipn_t_API.dtos
{
    public class NewFingerPrintDto
    {
        public string HuellaDact { get; set; } = string.Empty;
        public int NumControl { get; set; }
    }

        public class UpdateFingerPrintDto {
            public string HuellaDact { get; set; } = string.Empty;
        }
        public class FingerPrintDto
        {
            public int Id { get; set; }
            public string HuellaDact { get; set; } = string.Empty;
            public int NumControl { get; set; }
        }
    }
