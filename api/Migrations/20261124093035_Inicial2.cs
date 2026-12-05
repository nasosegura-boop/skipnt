using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace skipn_t_API.Migrations
{
    /// <inheritdoc />
    public partial class Inicial2 : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_Attendance_NumControl",
                table: "Attendance");

            migrationBuilder.DropColumn(
                name: "DiaFecha",
                table: "Classes");

            migrationBuilder.DropColumn(
                name: "HoraLlegada",
                table: "Classes");

            migrationBuilder.AlterColumn<string>(
                name: "HuellaDact",
                table: "FingerPrints",
                type: "nvarchar(50)",
                maxLength: 50,
                nullable: false,
                oldClrType: typeof(string),
                oldType: "nvarchar(max)");

            migrationBuilder.AlterColumn<TimeOnly>(
                name: "HoraInicio",
                table: "Classes",
                type: "time",
                nullable: false,
                oldClrType: typeof(string),
                oldType: "nvarchar(max)");

            migrationBuilder.AlterColumn<TimeOnly>(
                name: "HoraFinal",
                table: "Classes",
                type: "time",
                nullable: false,
                oldClrType: typeof(string),
                oldType: "nvarchar(max)");

            migrationBuilder.AddColumn<int>(
                name: "DiaSemana",
                table: "Classes",
                type: "int",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.CreateIndex(
                name: "IX_FingerPrints_HuellaDact",
                table: "FingerPrints",
                column: "HuellaDact",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_Classes_ESP_Dispositivo",
                table: "Classes",
                column: "ESP_Dispositivo");

            migrationBuilder.CreateIndex(
                name: "IX_Classes_Num_Docente",
                table: "Classes",
                column: "Num_Docente");

            migrationBuilder.CreateIndex(
                name: "IX_Attendance_NumControl_CodigoClase_Fecha",
                table: "Attendance",
                columns: new[] { "NumControl", "CodigoClase", "Fecha" },
                unique: true);

            migrationBuilder.AddForeignKey(
                name: "FK_Classes_Devices_ESP_Dispositivo",
                table: "Classes",
                column: "ESP_Dispositivo",
                principalTable: "Devices",
                principalColumn: "EspID",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_Classes_Persons_Num_Docente",
                table: "Classes",
                column: "Num_Docente",
                principalTable: "Persons",
                principalColumn: "NumControl",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Classes_Devices_ESP_Dispositivo",
                table: "Classes");

            migrationBuilder.DropForeignKey(
                name: "FK_Classes_Persons_Num_Docente",
                table: "Classes");

            migrationBuilder.DropIndex(
                name: "IX_FingerPrints_HuellaDact",
                table: "FingerPrints");

            migrationBuilder.DropIndex(
                name: "IX_Classes_ESP_Dispositivo",
                table: "Classes");

            migrationBuilder.DropIndex(
                name: "IX_Classes_Num_Docente",
                table: "Classes");

            migrationBuilder.DropIndex(
                name: "IX_Attendance_NumControl_CodigoClase_Fecha",
                table: "Attendance");

            migrationBuilder.DropColumn(
                name: "DiaSemana",
                table: "Classes");

            migrationBuilder.AlterColumn<string>(
                name: "HuellaDact",
                table: "FingerPrints",
                type: "nvarchar(max)",
                nullable: false,
                oldClrType: typeof(string),
                oldType: "nvarchar(50)",
                oldMaxLength: 50);

            migrationBuilder.AlterColumn<string>(
                name: "HoraInicio",
                table: "Classes",
                type: "nvarchar(max)",
                nullable: false,
                oldClrType: typeof(TimeOnly),
                oldType: "time");

            migrationBuilder.AlterColumn<string>(
                name: "HoraFinal",
                table: "Classes",
                type: "nvarchar(max)",
                nullable: false,
                oldClrType: typeof(TimeOnly),
                oldType: "time");

            migrationBuilder.AddColumn<string>(
                name: "DiaFecha",
                table: "Classes",
                type: "nvarchar(max)",
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<DateTime>(
                name: "HoraLlegada",
                table: "Classes",
                type: "datetime2",
                nullable: false,
                defaultValue: new DateTime(1, 1, 1, 0, 0, 0, 0, DateTimeKind.Unspecified));

            migrationBuilder.CreateIndex(
                name: "IX_Attendance_NumControl",
                table: "Attendance",
                column: "NumControl");
        }
    }
}
