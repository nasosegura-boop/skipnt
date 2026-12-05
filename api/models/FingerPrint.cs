using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace skipn_t_API.models
{
    public class FingerPrint
    {
        [Key]
        public int Id { get; set; }
        public string HuellaDact { get; set; } = string.Empty;
        public int NumControl { get; set; }
        [ForeignKey(nameof(NumControl))]
        public Persons? Usuario { get; set; }
    }
}
