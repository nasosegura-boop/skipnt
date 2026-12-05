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

    protected override void OnModelCreating(ModelBuilder b)
    {
        b.Entity<Attendance>()
            .HasIndex(a => new { a.NumControl, a.CodigoClase, a.Fecha }).IsUnique();

        b.Entity<Classes>().HasOne(c => c.Dispositivo_ESP).WithMany()
            .HasForeignKey(c => c.ESP_Dispositivo).OnDelete(DeleteBehavior.Restrict);
        b.Entity<Classes>().HasOne(c => c.Docente).WithMany()
            .HasForeignKey(c => c.Num_Docente).OnDelete(DeleteBehavior.Restrict);

        b.Entity<FingerPrint>().Property(f => f.HuellaDact).HasMaxLength(50);
        b.Entity<FingerPrint>().HasIndex(f => f.HuellaDact).IsUnique();
    }
}