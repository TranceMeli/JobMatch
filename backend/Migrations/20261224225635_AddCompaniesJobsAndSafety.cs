using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace backend.Migrations
{
    /// <inheritdoc />
    public partial class AddCompaniesJobsAndSafety : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "JobId",
                table: "Interests",
                type: "INTEGER",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<DateTime>(
                name: "MatchSeenAt",
                table: "Interests",
                type: "TEXT",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "NotifyOnMatch",
                table: "AspNetUsers",
                type: "INTEGER",
                nullable: false,
                defaultValue: true);

            migrationBuilder.CreateTable(
                name: "Blocks",
                columns: table => new
                {
                    Id = table.Column<int>(type: "INTEGER", nullable: false)
                        .Annotation("Sqlite:Autoincrement", true),
                    BlockerId = table.Column<string>(type: "TEXT", nullable: false),
                    BlockedId = table.Column<string>(type: "TEXT", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "TEXT", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Blocks", x => x.Id);
                    table.ForeignKey(
                        name: "FK_Blocks_AspNetUsers_BlockedId",
                        column: x => x.BlockedId,
                        principalTable: "AspNetUsers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_Blocks_AspNetUsers_BlockerId",
                        column: x => x.BlockerId,
                        principalTable: "AspNetUsers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "JobPostings",
                columns: table => new
                {
                    Id = table.Column<int>(type: "INTEGER", nullable: false)
                        .Annotation("Sqlite:Autoincrement", true),
                    CompanyUserId = table.Column<string>(type: "TEXT", nullable: false),
                    Title = table.Column<string>(type: "TEXT", nullable: false),
                    JobType = table.Column<string>(type: "TEXT", nullable: false),
                    Location = table.Column<string>(type: "TEXT", nullable: false),
                    WorkModel = table.Column<string>(type: "TEXT", nullable: false),
                    SalaryMin = table.Column<int>(type: "INTEGER", nullable: true),
                    SalaryMax = table.Column<int>(type: "INTEGER", nullable: true),
                    Skills = table.Column<string>(type: "TEXT", nullable: false),
                    Tasks = table.Column<string>(type: "TEXT", nullable: false),
                    IsActive = table.Column<bool>(type: "INTEGER", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "TEXT", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "TEXT", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_JobPostings", x => x.Id);
                    table.ForeignKey(
                        name: "FK_JobPostings_AspNetUsers_CompanyUserId",
                        column: x => x.CompanyUserId,
                        principalTable: "AspNetUsers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "Reports",
                columns: table => new
                {
                    Id = table.Column<int>(type: "INTEGER", nullable: false)
                        .Annotation("Sqlite:Autoincrement", true),
                    ReporterId = table.Column<string>(type: "TEXT", nullable: false),
                    TargetUserId = table.Column<string>(type: "TEXT", nullable: false),
                    JobId = table.Column<int>(type: "INTEGER", nullable: true),
                    Reason = table.Column<string>(type: "TEXT", nullable: false),
                    Description = table.Column<string>(type: "TEXT", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "TEXT", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Reports", x => x.Id);
                    table.ForeignKey(
                        name: "FK_Reports_AspNetUsers_ReporterId",
                        column: x => x.ReporterId,
                        principalTable: "AspNetUsers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_Reports_AspNetUsers_TargetUserId",
                        column: x => x.TargetUserId,
                        principalTable: "AspNetUsers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_Reports_JobPostings_JobId",
                        column: x => x.JobId,
                        principalTable: "JobPostings",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.SetNull);
                });

            // Unternehmen liefen bisher unter der Rolle Admin
            migrationBuilder.Sql("""
                INSERT INTO AspNetRoles (Id, Name, NormalizedName, ConcurrencyStamp)
                SELECT lower(hex(randomblob(16))), 'Company', 'COMPANY', lower(hex(randomblob(16)))
                WHERE NOT EXISTS (SELECT 1 FROM AspNetRoles WHERE NormalizedName = 'COMPANY');

                UPDATE AspNetUserRoles
                SET RoleId = (SELECT Id FROM AspNetRoles WHERE NormalizedName = 'COMPANY')
                WHERE RoleId = (SELECT Id FROM AspNetRoles WHERE NormalizedName = 'ADMIN')
                  AND UserId IN (SELECT UserId FROM Profiles);
                """);

            // Je beantworteter Jobkategorie eine Stelle aus den bisherigen Profilangaben
            migrationBuilder.Sql("""
                INSERT INTO JobPostings (CompanyUserId, Title, JobType, Location, WorkModel, SalaryMin, SalaryMax, Skills, Tasks, IsActive, CreatedAt, UpdatedAt)
                SELECT p.UserId,
                       coalesce(nullif(trim(json_extract(p.Data, '$.jobtitle')), ''), r.JobType),
                       r.JobType,
                       coalesce(nullif(trim(json_extract(p.Data, '$.locations[0]')), ''), 'Nach Absprache'),
                       coalesce(json_extract(p.Data, '$.remoteOptions[0]'), 'Hybrid'),
                       CAST(nullif(json_extract(p.Data, '$.salaryMin'), '') AS INTEGER),
                       CAST(nullif(json_extract(p.Data, '$.salaryMax'), '') AS INTEGER),
                       coalesce(json_extract(p.Data, '$.requiredSkills'), '[]'),
                       coalesce(nullif(trim(json_extract(p.Data, '$.bio')), ''), 'Beschreibung folgt.'),
                       1, r.UpdatedAt, r.UpdatedAt
                FROM QuestionnaireResponses r
                JOIN Profiles p ON p.UserId = r.UserId
                JOIN AspNetUserRoles ur ON ur.UserId = r.UserId
                JOIN AspNetRoles ro ON ro.Id = ur.RoleId AND ro.NormalizedName = 'COMPANY';

                UPDATE Interests
                SET JobId = coalesce((
                    SELECT j.Id FROM JobPostings j
                    WHERE j.JobType = Interests.JobType AND j.CompanyUserId IN (Interests.FromUserId, Interests.ToUserId)
                    LIMIT 1), 0);

                DELETE FROM Interests
                WHERE JobId = 0
                   OR FromUserId NOT IN (SELECT Id FROM AspNetUsers)
                   OR ToUserId NOT IN (SELECT Id FROM AspNetUsers);
                """);

            migrationBuilder.DropIndex(
                name: "IX_Interests_FromUserId_ToUserId_JobType",
                table: "Interests");

            migrationBuilder.DropColumn(
                name: "JobType",
                table: "Interests");

            migrationBuilder.CreateIndex(
                name: "IX_Interests_FromUserId_ToUserId_JobId",
                table: "Interests",
                columns: new[] { "FromUserId", "ToUserId", "JobId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_Interests_JobId",
                table: "Interests",
                column: "JobId");

            migrationBuilder.CreateIndex(
                name: "IX_Interests_ToUserId",
                table: "Interests",
                column: "ToUserId");

            migrationBuilder.CreateIndex(
                name: "IX_Blocks_BlockedId",
                table: "Blocks",
                column: "BlockedId");

            migrationBuilder.CreateIndex(
                name: "IX_Blocks_BlockerId_BlockedId",
                table: "Blocks",
                columns: new[] { "BlockerId", "BlockedId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_JobPostings_CompanyUserId",
                table: "JobPostings",
                column: "CompanyUserId");

            migrationBuilder.CreateIndex(
                name: "IX_JobPostings_JobType_IsActive",
                table: "JobPostings",
                columns: new[] { "JobType", "IsActive" });

            migrationBuilder.CreateIndex(
                name: "IX_Reports_JobId",
                table: "Reports",
                column: "JobId");

            migrationBuilder.CreateIndex(
                name: "IX_Reports_ReporterId",
                table: "Reports",
                column: "ReporterId");

            migrationBuilder.CreateIndex(
                name: "IX_Reports_TargetUserId",
                table: "Reports",
                column: "TargetUserId");

            migrationBuilder.AddForeignKey(
                name: "FK_Interests_AspNetUsers_FromUserId",
                table: "Interests",
                column: "FromUserId",
                principalTable: "AspNetUsers",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);

            migrationBuilder.AddForeignKey(
                name: "FK_Interests_AspNetUsers_ToUserId",
                table: "Interests",
                column: "ToUserId",
                principalTable: "AspNetUsers",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);

            migrationBuilder.AddForeignKey(
                name: "FK_Interests_JobPostings_JobId",
                table: "Interests",
                column: "JobId",
                principalTable: "JobPostings",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder) =>
            // SQLite baut Tabellen dafür neu auf und braucht den Modellstand der Vorgänger-Migration, der dort fehlt
            throw new NotSupportedException("Diese Migration lässt sich nicht zurücknehmen. Spiele stattdessen eine Sicherung der Datenbank ein.");
    }
}
