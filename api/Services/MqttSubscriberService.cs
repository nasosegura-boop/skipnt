using MQTTnet;
using MQTTnet.Protocol;

namespace skipn_t_API.Services
{
    public class MqttSubscriberService : BackgroundService
    {
        private readonly IConfiguration _config;
        private readonly ILogger<MqttSubscriberService> _log;
        private readonly EventosHub _hub;
        private IMqttClient? _client;

        public MqttSubscriberService(IConfiguration config, ILogger<MqttSubscriberService> log,
                                     EventosHub hub)
        {
            _config = config;
            _log = log;
            _hub = hub;
        }

        protected override async Task ExecuteAsync(CancellationToken ct)
        {
            _client = new MqttClientFactory().CreateMqttClient();
            _client.ApplicationMessageReceivedAsync += OnMessage;

            var options = new MqttClientOptionsBuilder()
                .WithTcpServer("localhost", 1883)
                .WithClientId("api-subscriber")
                .WithCredentials("api-subscriber", _config["Mqtt:Password"])
                .Build();

            var subOptions = new MqttClientSubscribeOptionsBuilder()
                .WithTopicFilter("skipnt/#", MqttQualityOfServiceLevel.AtLeastOnce)
                .Build();

            // Bucle de reconexión: también cubre que el broker aún no haya arrancado
            while (!ct.IsCancellationRequested)
            {
                try
                {
                    if (!_client.IsConnected)
                    {
                        await _client.ConnectAsync(options, ct);
                        await _client.SubscribeAsync(subOptions, ct);
                        _log.LogInformation("Suscriptor MQTT conectado a skipnt/#");
                    }
                }
                catch (Exception ex) when (ex is not OperationCanceledException)
                {
                    _log.LogWarning("Suscriptor MQTT sin conexión: {Msg}. Reintento en 5 s", ex.Message);
                }

                try { await Task.Delay(5000, ct); }
                catch (OperationCanceledException) { break; }
            }

            if (_client.IsConnected) await _client.DisconnectAsync();
        }

        private Task OnMessage(MqttApplicationMessageReceivedEventArgs e)
        {
            var topic = e.ApplicationMessage.Topic;
            var payload = e.ApplicationMessage.ConvertPayloadToString();

            Console.WriteLine($"[SUB] {topic} => {payload}");
            _hub.Publicar(topic, payload);

            var partes = topic.Split('/');          // skipnt/{tipo}/{espId}
            if (partes.Length == 3)
            {
                switch (partes[1])
                {
                    case "respuesta":
                        // aquí reaccionas a la respuesta del broker (guardar, notificar, etc.)
                        break;
                    case "asistencia":
                    case "huella":
                    case "heartbeat":
                        // eventos que mandaron los ESP32
                        break;
                }
            }
            return Task.CompletedTask;
        }
    }
}