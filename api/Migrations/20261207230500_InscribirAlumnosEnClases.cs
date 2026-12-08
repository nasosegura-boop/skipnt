using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace skipn_t_API.Migrations
{
    public partial class InscribirAlumnosEnClases : Migration
    {
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "ClassEnrollments",
                columns: table => new
                {
                    ClassKey = table.Column<string>(type: "nvarchar(450)", nullable: false),
                    StudentNumControl = table.Column<int>(type: "int", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ClassEnrollments", x => new { x.ClassKey, x.StudentNumControl });
                    table.ForeignKey(
                        name: "FK_ClassEnrollments_Classes_ClassKey",
                        column: x => x.ClassKey,
                        principalTable: "Classes",
                        principalColumn: "Clave",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_ClassEnrollments_Persons_StudentNumControl",
                        column: x => x.StudentNumControl,
                        principalTable: "Persons",
                        principalColumn: "NumControl",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_ClassEnrollments_StudentNumControl",
                table: "ClassEnrollments",
                column: "StudentNumControl");
        }

        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(name: "ClassEnrollments");
        }
    }
}
