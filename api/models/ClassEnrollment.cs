namespace skipn_t_API.models
{
    public class ClassEnrollment
    {
        public string ClassKey { get; set; } = string.Empty;
        public Classes? Class { get; set; }
        public int StudentNumControl { get; set; }
        public Persons? Student { get; set; }
    }
}
