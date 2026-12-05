using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace skipn_t_API.Migrations
{
    /// <inheritdoc />
    public partial class Inicial : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "Classes",
                columns: table => new
                {
                    Clave = table.Column<string>(type: "nvarchar(450)", nullable: false),
                    Carrera = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    Nombre = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    Aula = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    HoraInicio = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    HoraFinal = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    DiaFecha = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    Bloqueo = table.Column<bool>(type: "bit", nullable: false),
                    HoraLlegada = table.Column<DateTime>(type: "datetime2", nullable: false),
                    ESP_Dispositivo = table.Column<int>(type: "int", nullable: false),
                    Num_Docente = table.Column<int>(type: "int", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Classes", x => x.Clave);
                });

            migrationBuilder.CreateTable(
                name: "Devices",
                columns: table => new
                {
                    EspID = table.Column<int>(type: "int", nullable: false),
                    MacAddress = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    Ubicacion = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    UltimaVezActivo = table.Column<DateTime>(type: "datetime2", nullable: false),
                    EstadoDispositivo = table.Column<int>(type: "int", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Devices", x => x.EspID);
                });

            migrationBuilder.CreateTable(
                name: "Persons",
                columns: table => new
                {
                    NumControl = table.Column<int>(type: "int", nullable: false),
                    Nombre = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    ApellidoP = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    ApellidoM = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    RolPersona = table.Column<int>(type: "int", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Persons", x => x.NumControl);
                });

            migrationBuilder.CreateTable(
                name: "Attendance",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    HoraLlegada = table.Column<DateTime>(type: "datetime2", nullable: false),
                    Fecha = table.Column<DateOnly>(type: "date", nullable: false),
                    EstadoAsistencia = table.Column<int>(type: "int", nullable: true),
                    NumControl = table.Column<int>(type: "int", nullable: false),
                    CodigoClase = table.Column<string>(type: "nvarchar(450)", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Attendance", x => x.Id);
                    table.ForeignKey(
                        name: "FK_Attendance_Classes_CodigoClase",
                        column: x => x.CodigoClase,
                        principalTable: "Classes",
                        principalColumn: "Clave",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_Attendance_Persons_NumControl",
                        column: x => x.NumControl,
                        principalTable: "Persons",
                        principalColumn: "NumControl",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "FingerPrints",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    HuellaDact = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    NumControl = table.Column<int>(type: "int", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_FingerPrints", x => x.Id);
                    table.ForeignKey(
                        name: "FK_FingerPrints_Persons_NumControl",
                        column: x => x.NumControl,
                        principalTable: "Persons",
                        principalColumn: "NumControl",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "Users",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    NombreUsuario = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    Contrasena = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    NumCont_Usuario = table.Column<int>(type: "int", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Users", x => x.Id);
                    table.ForeignKey(
                        name: "FK_Users_Persons_NumCont_Usuario",
                        column: x => x.NumCont_Usuario,
                        principalTable: "Persons",
                        principalColumn: "NumControl");
                });

            migrationBuilder.CreateIndex(
                name: "IX_Attendance_CodigoClase",
                table: "Attendance",
                column: "CodigoClase");

            migrationBuilder.CreateIndex(
                name: "IX_Attendance_NumControl",
                table: "Attendance",
                column: "NumControl");

            migrationBuilder.CreateIndex(
                name: "IX_FingerPrints_NumControl",
                table: "FingerPrints",
                column: "NumControl");

            migrationBuilder.CreateIndex(
                name: "IX_Users_NumCont_Usuario",
                table: "Users",
                column: "NumCont_Usuario");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "Attendance");

            migrationBuilder.DropTable(
                name: "Devices");

            migrationBuilder.DropTable(
                name: "FingerPrints");

            migrationBuilder.DropTable(
                name: "Users");

            migrationBuilder.DropTable(
                name: "Classes");

            migrationBuilder.DropTable(
                name: "Persons");
        }
    }
}
