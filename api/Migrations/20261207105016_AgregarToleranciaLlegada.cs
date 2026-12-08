using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace skipn_t_API.Migrations
{
    /// <inheritdoc />
    public partial class AgregarToleranciaLlegada : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "ToleranciaLlegadaMin",
                table: "Classes",
                type: "int",
                nullable: false,
                defaultValue: 10);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "ToleranciaLlegadaMin",
                table: "Classes");
        }
    }
}
