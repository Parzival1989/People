using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;
using People.Api.Domain;

namespace People.Api.Data;

public class AppDb(DbContextOptions<AppDb> options) : DbContext(options)
{
    public DbSet<Person> People => Set<Person>();
    public DbSet<Interaction> Interactions => Set<Interaction>();

    protected override void ConfigureConventions(ModelConfigurationBuilder b)
    {
        // Always read and write UTC so Postgres (timestamptz) and SQLite behave the same.
        b.Properties<DateTime>().HaveConversion<UtcConverter>();
        b.Properties<Circle>().HaveConversion<string>().HaveMaxLength(16);
        b.Properties<InteractionKind>().HaveConversion<string>().HaveMaxLength(16);
    }

    protected override void OnModelCreating(ModelBuilder m)
    {
        m.Entity<Person>(e =>
        {
            e.Property(p => p.Name).HasMaxLength(120).IsRequired();
            e.Property(p => p.Nickname).HasMaxLength(80);
            e.Property(p => p.Relation).HasMaxLength(60);
            e.Property(p => p.HowWeMet).HasMaxLength(500);
            e.Property(p => p.Notes).HasMaxLength(4000);
            e.HasMany(p => p.Interactions).WithOne(i => i.Person!)
                .HasForeignKey(i => i.PersonId).OnDelete(DeleteBehavior.Cascade);
        });
        m.Entity<Interaction>(e =>
        {
            e.Property(i => i.Note).HasMaxLength(2000);
            e.HasIndex(i => new { i.PersonId, i.OccurredAt });
        });
    }
}

public class UtcConverter() : ValueConverter<DateTime, DateTime>(
    v => v.Kind == DateTimeKind.Unspecified ? DateTime.SpecifyKind(v, DateTimeKind.Utc) : v.ToUniversalTime(),
    v => DateTime.SpecifyKind(v, DateTimeKind.Utc));
