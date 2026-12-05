using System.Text.Json.Serialization;
using Microsoft.EntityFrameworkCore;
using skipn_t_API.Services;

var builder = WebApplication.CreateBuilder(args);
var connectionString = builder.Configuration.GetConnectionString("SkipntDBContext")
    ?? throw new InvalidOperationException("Connection string 'SkipntDBContext' not found.");

builder.Services.AddDbContext<SkipntDBContext>(o => o.UseSqlServer(connectionString));

builder.Services.AddScoped<AttendanceService>();
builder.Services.AddSingleton<MqttBrokerService>();
builder.Services.AddSingleton<EventosHub>();
builder.Services.AddHostedService(sp => sp.GetRequiredService<MqttBrokerService>());

builder.Services.AddControllers()
    .AddJsonOptions(o => o.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter()));
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

builder.Services.AddCors(options => options.AddPolicy("Frontend", policy =>
{
    var origins = builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>()
        ?? (builder.Environment.IsDevelopment() ? ["http://localhost:5173"] : []);
    policy.WithOrigins(origins).AllowAnyHeader().AllowAnyMethod();
}));

var app = builder.Build();

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

app.UseCors("Frontend");
app.UseAuthorization();
app.MapControllers();
app.Run();