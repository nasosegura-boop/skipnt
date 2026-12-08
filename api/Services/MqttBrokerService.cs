using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using MQTTnet;
using MQTTnet.Protocol;
using MQTTnet.Server;
using skipn_t_API.dtos;

namespace skipn_t_API.Services
{
    public class EnrolarHuellaMsg
    {
        public int NumControl { get; set; }
        public string HuellaDact { get; set; } = string.Empty;
    }

    public class ProgresoEnrolamientoMsg
    {
        public int NumControl { get; set; }
        public int Paso { get; set; }
        public int Total { get; set; }
        public string Estado { get; set; } = string.Empty;
        public string Mensaje { get; set; } = string.Empty;
    }

    public class EstadoTouchMsg
    {
        public bool? Tocado { get; set; }
    }

    public class MqttBrokerService : BackgroundService
    {
        private readonly IServiceScopeFactory _scopeFactory;
        private readonly IConfiguration _config;
        private readonly ILogger<MqttBrokerService> _log;
        private readonly EventosHub _eventos;
        private MqttServer? _server;
        private static readonly JsonSerializerOptions JsonOpts = new() { PropertyNameCaseInsensitive = true };

        public MqttBrokerService(IServiceScopeFactory scopeFactory, IConfiguration config,
                                 ILogger<MqttBrokerService> log, EventosHub eventos)
        {
            _scopeFactory = scopeFactory;
            _config = config;
            _log = log;
            _eventos = eventos;
        }

        protected override async Task ExecuteAsync(CancellationToken ct)
        {
            var options = new MqttServerOptionsBuilder()
                .WithDefaultEndpoint()
                .WithDefaultEndpointPort(1883)
                .Build();

            _server = new MqttServerFactory().CreateMqttServer(options);

            _server.ValidatingConnectionAsync += async e =>
            {
                var clave = _config["Mqtt:Password"];
                if (e.Password != clave)
                {
                    e.ReasonCode = MqttConnectReasonCode.BadUserNameOrPassword;
                    return;
                }
                if (e.ClientId == "api-subscriber") return;   // cliente interno

                if (!e.ClientId.StartsWith("esp-") || !int.TryParse(e.ClientId[4..], out var espId))
                {
                    e.ReasonCode = MqttConnectReasonCode.ClientIdentifierNotValid;
                    return;
                }

                using var scope = _scopeFactory.CreateScope();
                var db = scope.ServiceProvider.GetRequiredService<SkipntDBContext>();
                if (!await db.Devices.AnyAsync(d => d.EspID == espId))
                    e.ReasonCode = MqttConnectReasonCode.ClientIdentifierNotValid;
            };

            _server.InterceptingPublishAsync += async e =>
            {
                // Mensajes inyectados por el propio servidor: dejarlos pasar
                if (string.IsNullOrEmpty(e.ClientId)) return;

                // El suscriptor interno no publica
                if (e.ClientId == "api-subscriber") { e.ProcessPublish = false; return; }

                var partes = e.ApplicationMessage.Topic.Split('/');   // skipnt/{tipo}/{espId}
                if (partes.Length != 3 || partes[0] != "skipnt" || !int.TryParse(partes[2], out var espId)
                    || e.ClientId != $"esp-{espId}"
                    || partes[1] is not ("acceso" or "asistencia" or "enrolamiento" or "heartbeat" or "huella" or "touch" or "distancia" or "cerradura"))
                {
                    e.ProcessPublish = false;
                    return;
                }

                e.ProcessPublish = true;

                try
                {
                    using var scope = _scopeFactory.CreateScope();
                    var db = scope.ServiceProvider.GetRequiredService<SkipntDBContext>();
                    var device = await db.Devices.FindAsync(espId);
                    if (device is not null)
                    {
                        device.UltimaVezActivo = DateTime.UtcNow;
                        device.EstadoDispositivo = Estados.Activo;
                        await db.SaveChangesAsync();
                    }
                    var payload = e.ApplicationMessage.ConvertPayloadToString();

                    if (partes[1] is "touch" or "heartbeat" or "cerradura")
                        _eventos.Publicar(e.ApplicationMessage.Topic, payload);

                    if (partes[1] == "enrolamiento")
                    {
                        var progress = JsonSerializer.Deserialize<ProgresoEnrolamientoMsg>(payload, JsonOpts);
                        if (progress is null ||
                            progress.NumControl < 1 ||
                            progress.Paso is < 0 or > 3 ||
                            progress.Total != 3 ||
                            progress.Estado is not ("capturando" or "retirar" or "verificando" or "error") ||
                            (progress.Estado != "error" && progress.Paso == 0) ||
                            string.IsNullOrWhiteSpace(progress.Mensaje) ||
                            !await db.Persons.AnyAsync(person => person.NumControl == progress.NumControl))
                        {
                            _log.LogWarning("Progreso de enrolamiento inválido recibido de ESP {Id}", espId);
                            return;
                        }

                        _eventos.PublicarEnrolamiento(
                            progress.NumControl,
                            e.ApplicationMessage.Topic,
                            payload);
                        return;
                    }

                    if (partes[1] == "touch")
                    {
                        var touch = JsonSerializer.Deserialize<EstadoTouchMsg>(payload, JsonOpts);
                        if (touch?.Tocado is not bool tocado)
                        {
                            _log.LogWarning("Lectura táctil inválida recibida de ESP {Id}", espId);
                            return;
                        }

                        if (tocado)
                        {
                            var attendanceService = scope.ServiceProvider.GetRequiredService<AttendanceService>();
                            var dentroDeHorario = await attendanceService.HayClaseActivaAsync(espId);
                            var comando = dentroDeHorario ? "ALTO" : "FALTA";
                            await Publicar($"skipnt/comando/{espId}", comando);
                            _log.LogInformation(
                                "ESP {Id} solicita acceso: {Comando}",
                                espId,
                                comando);
                        }
                    }

                    if (partes[1] == "acceso")
                    {
                        if (payload != "AS608")
                        {
                            _log.LogWarning("Solicitud de acceso inválida recibida de ESP {Id}", espId);
                            return;
                        }

                        var attendanceService = scope.ServiceProvider.GetRequiredService<AttendanceService>();
                        var dentroDeHorario = await attendanceService.HayClaseActivaAsync(espId);
                        var comando = dentroDeHorario ? "ACCESO:ALTO" : "ACCESO:FALTA";
                        await Publicar($"skipnt/comando/{espId}", comando);
                        _log.LogInformation(
                            "ESP {Id} solicita acceso por huella: {Comando}",
                            espId,
                            comando);
                    }

                    if (partes[1] == "asistencia")
                    {
                        var msg = JsonSerializer.Deserialize<RegistrarAsistenciaDto>(payload, JsonOpts);
                        if (msg is null || msg.EspID != espId || string.IsNullOrWhiteSpace(msg.HuellaDact))
                        {
                            _log.LogWarning("Solicitud de asistencia inválida recibida de ESP {Id}", espId);
                            return;
                        }
                        var service = scope.ServiceProvider.GetRequiredService<AttendanceService>();
                        var (ok, mensaje) = await service.RegistrarAsync(espId, msg.HuellaDact);
                        _log.LogInformation("ESP {Id} asistencia: {Ok} {Msg}", espId, ok, mensaje);
                        await Publicar($"skipnt/respuesta/{espId}", new { ok, mensaje });
                    }
                    else if (partes[1] == "huella")
                    {
                        var msg = JsonSerializer.Deserialize<EnrolarHuellaMsg>(payload, JsonOpts);
                        if (msg is null) return;
                        var service = scope.ServiceProvider.GetRequiredService<AttendanceService>();
                        var (ok, mensaje) = await service.EnrolarHuellaAsync(msg.NumControl, msg.HuellaDact);
                        _log.LogInformation("ESP {Id} huella: {Ok} {Msg}", espId, ok, mensaje);
                        var estadoEnrolamiento = ok ? "confirmada" : "error";
                        var eventoEnrolamiento = JsonSerializer.Serialize(new
                        {
                            numControl = msg.NumControl,
                            paso = 3,
                            total = 3,
                            estado = estadoEnrolamiento,
                            mensaje
                        });
                        _eventos.PublicarEnrolamiento(
                            msg.NumControl,
                            $"skipnt/enrolamiento/{espId}",
                            eventoEnrolamiento);
                        await Publicar($"skipnt/respuesta/{espId}", new
                        {
                            ok,
                            mensaje,
                            numControl = msg.NumControl,
                            huellaDact = msg.HuellaDact
                        });
                    }
                }
                catch (Exception ex)
                {
                    _log.LogError(ex, "Error procesando {Topic}", e.ApplicationMessage.Topic);
                }
            };

            _server.ClientConnectedAsync += e =>
            {
                _log.LogInformation("Conectado: {Id}", e.ClientId);
                return Task.CompletedTask;
            };
            _server.ClientDisconnectedAsync += e =>
            {
                _log.LogWarning("Desconectado: {Id} ({Tipo})", e.ClientId, e.DisconnectType);
                return Task.CompletedTask;
            };

            await _server.StartAsync();
            try { await Task.Delay(Timeout.Infinite, ct); }
            catch (TaskCanceledException) { }
            await _server.StopAsync();
        }

        public Task EnviarComandoAsync(int espId, string comando, CancellationToken cancellationToken)
            => Publicar($"skipnt/comando/{espId}", comando).WaitAsync(cancellationToken);

        private Task Publicar(string topic, object payload)
        {
            var msg = new MqttApplicationMessageBuilder()
                .WithTopic(topic)
                .WithPayload(payload is string text ? text : JsonSerializer.Serialize(payload))
                .Build();
            return _server!.InjectApplicationMessage(new InjectedMqttApplicationMessage(msg));
        }

    }
}