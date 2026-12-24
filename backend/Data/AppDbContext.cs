using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;
using RefreshTokens.Api.Entities;

namespace RefreshTokens.Api.Data;

public class AppDbContext(DbContextOptions<AppDbContext> options)
    : IdentityDbContext<ApplicationUser>(options)
{
    public DbSet<RefreshToken> RefreshTokens => Set<RefreshToken>();
    public DbSet<Profile> Profiles => Set<Profile>();
    public DbSet<QuestionnaireResponse> QuestionnaireResponses => Set<QuestionnaireResponse>();
    public DbSet<JobPosting> JobPostings => Set<JobPosting>();
    public DbSet<Interest> Interests => Set<Interest>();
    public DbSet<Block> Blocks => Set<Block>();
    public DbSet<Report> Reports => Set<Report>();

    protected override void OnModelCreating(ModelBuilder builder)
    {
        base.OnModelCreating(builder);

        builder.Entity<ApplicationUser>()
            .Property(u => u.NotifyOnMatch)
            .HasDefaultValue(true)
            .HasSentinel(true);

        builder.Entity<Profile>()
            .HasKey(p => p.UserId);

        builder.Entity<Profile>()
            .HasOne(p => p.User)
            .WithOne()
            .HasForeignKey<Profile>(p => p.UserId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Entity<QuestionnaireResponse>()
            .HasIndex(x => new { x.UserId, x.JobType })
            .IsUnique();

        builder.Entity<JobPosting>(job =>
        {
            job.HasIndex(x => new { x.JobType, x.IsActive });
            job.HasOne<ApplicationUser>().WithMany().HasForeignKey(x => x.CompanyUserId).OnDelete(DeleteBehavior.Cascade);
        });

        builder.Entity<Interest>(interest =>
        {
            interest.HasIndex(x => new { x.FromUserId, x.ToUserId, x.JobId }).IsUnique();
            interest.HasOne(x => x.Job).WithMany().HasForeignKey(x => x.JobId).OnDelete(DeleteBehavior.Cascade);
            interest.HasOne<ApplicationUser>().WithMany().HasForeignKey(x => x.FromUserId).OnDelete(DeleteBehavior.Cascade);
            interest.HasOne<ApplicationUser>().WithMany().HasForeignKey(x => x.ToUserId).OnDelete(DeleteBehavior.Cascade);
        });

        builder.Entity<Block>(block =>
        {
            block.HasIndex(x => new { x.BlockerId, x.BlockedId }).IsUnique();
            block.HasOne<ApplicationUser>().WithMany().HasForeignKey(x => x.BlockerId).OnDelete(DeleteBehavior.Cascade);
            block.HasOne<ApplicationUser>().WithMany().HasForeignKey(x => x.BlockedId).OnDelete(DeleteBehavior.Cascade);
        });

        builder.Entity<Report>(report =>
        {
            report.HasOne<ApplicationUser>().WithMany().HasForeignKey(x => x.ReporterId).OnDelete(DeleteBehavior.Cascade);
            report.HasOne<ApplicationUser>().WithMany().HasForeignKey(x => x.TargetUserId).OnDelete(DeleteBehavior.Cascade);
            report.HasOne<JobPosting>().WithMany().HasForeignKey(x => x.JobId).OnDelete(DeleteBehavior.SetNull);
        });
    }
}
