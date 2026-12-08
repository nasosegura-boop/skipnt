using Microsoft.EntityFrameworkCore;
using skipn_t_API.models;

public class SkipntDBContext(DbContextOptions<SkipntDBContext> options) : DbContext(options)
{
    public DbSet<Users> Users { get; set; }
    public DbSet<Classes> Classes { get; set; }
    public DbSet<Device> Devices { get; set; }
    public DbSet<Persons> Persons { get; set; }
    public DbSet<FingerPrint> FingerPrints { get; set; }
    public DbSet<Attendance> Attendance { get; set; }
    public DbSet<ClassEnrollment> ClassEnrollments { get; set; }

    protected override void OnModelCreating(ModelBuilder b)
    {
        b.Entity<Classes>().Property(c => c.ToleranciaLlegadaMin).HasDefaultValue(10);

        b.Entity<Attendance>()
            .HasIndex(a => new { a.NumControl, a.CodigoClase, a.Fecha }).IsUnique();

        b.Entity<ClassEnrollment>().HasKey(e => new { e.ClassKey, e.StudentNumControl });
        b.Entity<ClassEnrollment>().HasOne(e => e.Class).WithMany(c => c.Enrollments)
            .HasForeignKey(e => e.ClassKey).OnDelete(DeleteBehavior.Cascade);
        b.Entity<ClassEnrollment>().HasOne(e => e.Student).WithMany(p => p.Enrollments)
            .HasForeignKey(e => e.StudentNumControl).OnDelete(DeleteBehavior.Cascade);

        b.Entity<Classes>().HasOne(c => c.Dispositivo_ESP).WithMany()
            .HasForeignKey(c => c.ESP_Dispositivo).OnDelete(DeleteBehavior.Restrict);
        b.Entity<Classes>().HasOne(c => c.Docente).WithMany()
            .HasForeignKey(c => c.Num_Docente).OnDelete(DeleteBehavior.Restrict);

        b.Entity<FingerPrint>().Property(f => f.HuellaDact).HasMaxLength(50);
        b.Entity<FingerPrint>().HasIndex(f => f.HuellaDact).IsUnique();
    }
}