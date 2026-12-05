using System.Collections.Concurrent;
using System.Text.Json;
using System.Threading.Channels;
using Microsoft.AspNetCore.Mvc;

public class EventosHub
{
    private readonly ConcurrentDictionary<Guid, Channel<string>> _clientes = new();

    public void Publicar(string topic, string datos)
    {
        var json = JsonSerializer.Serialize(new { topic, datos, hora = DateTime.UtcNow });
        foreach (var c in _clientes.Values) c.Writer.TryWrite(json);
    }

    public (Guid, ChannelReader<string>) Suscribir()
    {
        var id = Guid.NewGuid();
        var canal = Channel.CreateBounded<string>(100);
        _clientes[id] = canal;
        return (id, canal.Reader);
    }

    public void Quitar(Guid id) => _clientes.TryRemove(id, out _);
}

[ApiController]
[Route("api/v1/eventos")]
public class EventosController(EventosHub hub) : ControllerBase
{
    [HttpGet]
    public async Task Escuchar(CancellationToken ct)
    {
        Response.ContentType = "text/event-stream";
        Response.Headers.CacheControl = "no-cache";
        var (id, lector) = hub.Suscribir();
        try
        {
            await Response.WriteAsync(": conectado\n\n", ct);
            await Response.Body.FlushAsync(ct);
            await foreach (var msg in lector.ReadAllAsync(ct))
            {
                await Response.WriteAsync($"data: {msg}\n\n", ct);
                await Response.Body.FlushAsync(ct);
            }
        }
        catch (OperationCanceledException) { }
        finally { hub.Quitar(id); }
    }

    [HttpGet("prueba")]
    public ContentResult Prueba() => Content("""
<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Estado de ESP32 - Skipn't</title>
  <style>
    :root {
      font-family: Inter, Roboto, Arial, sans-serif;
      color: #03254e;
      background: #f3f6f7;
      --navy: #03254e;
      --teal: #1b998b;
      --line: #dfe7e9;
      --muted: #748196;
      --good: #35a56f;
      --bad: #d94a57;
      --warning: #d99b16;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      min-height: 100vh;
      background: radial-gradient(circle at 85% 0, rgba(27,153,139,.10), transparent 28%), #f3f6f7;
    }
    .shell { width: min(1180px, calc(100% - 32px)); margin: 24px auto; }
    .topbar {
      display: flex; align-items: center; justify-content: space-between; gap: 16px;
      min-height: 82px; padding: 14px 20px; border-radius: 20px; color: #fff;
      background: linear-gradient(110deg, #03254e, #052f60);
      box-shadow: 0 6px 0 #021a38, 0 12px 24px rgba(3,37,78,.20);
    }
    .brand { display: flex; align-items: center; gap: 12px; }
    .brand-mark {
      display: grid; width: 44px; height: 44px; place-items: center;
      border-radius: 15px; background: var(--teal); font-size: 30px;
      box-shadow: inset 0 -3px 0 rgba(0,0,0,.20), inset 0 2px 0 rgba(255,255,255,.35);
    }
    .brand strong, .brand small { display: block; }
    .brand small { margin-top: 4px; color: rgba(255,255,255,.68); }
    .clock {
      min-width: 150px; text-align: right; padding: 9px 12px;
      border: 1px solid rgba(255,255,255,.12); border-radius: 14px;
      background: #021a38;
    }
    .clock strong { display: block; font-size: 18px; }
    .clock small { color: rgba(255,255,255,.68); }
    .view { margin-top: 20px; }
    .heading {
      display: flex; align-items: end; justify-content: space-between; gap: 16px;
      margin-bottom: 16px;
    }
    .heading h1 { margin: 0; font-size: 26px; }
    .heading p { margin: 5px 0 0; color: var(--muted); }
    .connection {
      display: inline-flex; align-items: center; gap: 8px; padding: 9px 12px;
      border: 1px solid var(--line); border-radius: 999px; background: #fff;
      font-size: 13px; font-weight: 700;
    }
    .dot { width: 9px; height: 9px; border-radius: 50%; background: var(--good); }
    .dot.offline { background: var(--bad); }
    .grid {
      display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 16px;
    }
    .card {
      min-height: 175px; padding: 18px; border: 1px solid var(--line);
      border-radius: 18px; background: #fff;
      box-shadow: 0 4px 0 #e2e8e8, 0 12px 28px rgba(3,37,78,.075);
    }
    .card-top { display: flex; align-items: center; justify-content: space-between; }
    .icon {
      display: grid; width: 42px; height: 42px; place-items: center;
      border-radius: 13px; background: #eaf3f1; font-size: 20px;
    }
    .label { margin-top: 18px; color: var(--muted); font-size: 13px; }
    .value { margin-top: 7px; font-size: 24px; font-weight: 800; }
    .detail { margin-top: 8px; color: var(--muted); font-size: 13px; }
    .badge {
      display: inline-flex; align-items: center; gap: 7px; margin-top: 10px;
      padding: 7px 10px; border-radius: 999px; background: #edf6f3;
      color: #147a6f; font-size: 12px; font-weight: 800;
    }
    .badge.danger { background: #fdecef; color: #b52c3b; }
    .badge.warning { background: #fff4d7; color: #9a6b00; }
    .room {
      margin-top: 16px; padding: 16px 18px; border: 1px solid var(--line);
      border-radius: 18px; background: #fff;
    }
    .room strong { display: block; margin-bottom: 5px; }
    .room span { color: var(--muted); }
    @media (max-width: 900px) { .grid { grid-template-columns: repeat(2, minmax(0,1fr)); } }
    @media (max-width: 560px) {
      .shell { width: min(100% - 20px, 1180px); margin-top: 10px; }
      .topbar { border-radius: 14px; }
      .clock { min-width: 115px; }
      .heading { align-items: start; flex-direction: column; }
      .grid { grid-template-columns: 1fr; }
    }
  </style>
</head>
<body>
  <div class="shell">
    <header class="topbar">
      <div class="brand">
        <span class="brand-mark">S</span>
        <div><strong>Skipn't</strong><small>Control de acceso escolar</small></div>
      </div>
      <div class="clock"><strong id="currentTime">--:--:--</strong><small id="currentDate">--</small></div>
    </header>

    <main class="view">
      <div class="heading">
        <div>
          <h1>Estado del ESP32</h1>
          <p>Monitoreo en tiempo real por Server-Sent Events</p>
        </div>
        <div class="connection"><span id="streamDot" class="dot"></span><span id="streamState">Conectando...</span></div>
      </div>

      <section class="grid" aria-label="Indicadores del dispositivo">
        <article class="card">
          <div class="card-top"><span class="icon">▥</span><span id="touchBadge" class="badge">Esperando</span></div>
          <div class="label">Pin táctil</div>
          <div id="touchValue" class="value">Sin actividad</div>
          <div id="touchDetail" class="detail">Sin detecciones recientes</div>
        </article>

        <article class="card">
          <div class="card-top"><span class="icon">◷</span><span class="badge">Pin táctil</span></div>
          <div class="label">Hora de la última pulsación</div>
          <div id="eventTime" class="value">--:--:--</div>
          <div id="eventDetail" class="detail">Esperando una pulsación</div>
        </article>

        <article class="card">
          <div class="card-top"><span class="icon">▣</span><span id="lockBadge" class="badge">Esperando</span></div>
          <div id="lockLabel" class="label">Bloqueo configurado del salón</div>
          <div id="lockValue" class="value">Sin confirmar</div>
          <div id="lockDetail" class="detail">Se muestra la política configurada para la clase asociada</div>
        </article>

        <article class="card">
          <div class="card-top"><span class="icon">⌁</span><span id="heartbeatBadge" class="badge warning">Sin señal</span></div>
          <div class="label">Conectividad</div>
          <div id="heartbeatValue" class="value">Desconectado</div>
          <div id="heartbeatDetail" class="detail">No se recibió heartbeat</div>
        </article>

        <article class="card">
          <div class="card-top"><span class="icon">↔</span><span class="badge warning">Sin lectura</span></div>
          <div class="label">Distancia</div>
          <div class="value">-- mm</div>
          <div class="detail">Lectura no disponible</div>
        </article>
      </section>

      <section class="room">
        <strong id="roomTitle">Salón sin identificar</strong>
        <span id="roomDetail">Cargando clases y dispositivos asociados...</span>
      </section>
    </main>
  </div>

  <script>
    const state = {
      espId: null,
      devices: [],
      classes: []
    };

    function formatDate(date) {
      return new Intl.DateTimeFormat('es-MX', {
        weekday: 'short', day: '2-digit', month: 'short', year: 'numeric'
      }).format(date);
    }

    function formatTime(date) {
      return new Intl.DateTimeFormat('es-MX', {
        hour: '2-digit', minute: '2-digit', second: '2-digit'
      }).format(date);
    }

    function updateClock() {
      const now = new Date();
      document.getElementById('currentTime').textContent = formatTime(now);
      document.getElementById('currentDate').textContent = formatDate(now);
    }

    updateClock();
    setInterval(updateClock, 1000);

    function parsePayload(datos) {
      try { return JSON.parse(datos); } catch { return datos; }
    }

    async function loadConfiguration() {
      try {
        const [devicesResponse, classesResponse] = await Promise.all([
          fetch('/api/v1/devices'),
          fetch('/api/v1/classes')
        ]);
        if (!devicesResponse.ok || !classesResponse.ok) {
          throw new Error('No fue posible consultar dispositivos y clases.');
        }
        state.devices = await devicesResponse.json();
        state.classes = await classesResponse.json();
        if (!state.espId && state.devices.length > 0) {
          state.espId = state.devices[0].espID;
        }
        updateRoom();
        updateConnectivity();
      } catch (error) {
        console.error('Error cargando el estado del ESP32:', error);
        document.getElementById('roomDetail').textContent = 'No fue posible cargar la configuración del salón.';
        document.getElementById('heartbeatDetail').textContent = 'No fue posible consultar el estado del dispositivo.';
      }
    }

    function updateConnectivity() {
      const device = state.devices.find(item => item.espID === state.espId);
      const badge = document.getElementById('heartbeatBadge');
      const value = document.getElementById('heartbeatValue');
      const detail = document.getElementById('heartbeatDetail');

      if (!device) {
        badge.textContent = 'Sin dispositivo';
        badge.className = 'badge warning';
        value.textContent = 'Sin datos';
        detail.textContent = 'No hay un dispositivo registrado en la API';
        return;
      }

      const online = device.estadoDispositivo === 'Activo';
      badge.textContent = online ? 'Conectado' : 'Sin señal';
      badge.className = `badge ${online ? '' : 'danger'}`;
      value.textContent = online ? 'En línea' : 'Desconectado';
      const lastSeen = device.ultimaVezActivo;
      detail.textContent = lastSeen
        ? `Última actividad: ${formatTime(new Date(lastSeen.endsWith('Z') ? lastSeen : `${lastSeen}Z`))}`
        : 'No se recibió actividad del dispositivo';
    }

    function updateRoom() {
      if (!state.espId) return;
      const device = state.devices.find(item => item.espID === state.espId);
      const classItem = state.classes.find(item => item.esp_Dispositivo === state.espId);

      document.getElementById('roomTitle').textContent =
        classItem?.aula ? `Salón ${classItem.aula}` : (device?.ubicacion || `ESP32 ${state.espId}`);
      document.getElementById('roomDetail').textContent =
        classItem
          ? `${classItem.nombre} · Clave ${classItem.clave} · ${classItem.bloqueo ? 'Clase bloqueada' : 'Clase disponible'}`
          : (device?.ubicacion || 'Dispositivo sin clase asociada');

      const lockBadge = document.getElementById('lockBadge');
      const lockValue = document.getElementById('lockValue');
      const lockDetail = document.getElementById('lockDetail');
      if (classItem) {
        lockBadge.textContent = classItem.bloqueo ? 'Bloqueada' : 'Disponible';
        lockBadge.className = `badge ${classItem.bloqueo ? 'danger' : ''}`;
        lockValue.textContent = classItem.bloqueo ? 'Bloqueo activo' : 'Sin bloqueo';
        lockDetail.textContent = `Política de acceso de la clase ${classItem.clave}; no es un estado físico reportado`;
      } else {
        lockBadge.textContent = 'Sin clase';
        lockBadge.className = 'badge warning';
        lockValue.textContent = 'No configurado';
        lockDetail.textContent = 'No hay una clase asociada a este dispositivo';
      }
    }

    function setEspId(topic) {
      const parts = topic.split('/');
      if (parts.length === 3) {
        state.espId = Number(parts[2]) || state.espId;
        updateRoom();
        updateConnectivity();
      }
    }

    function registerHeartbeat(topic, payload) {
      setEspId(topic);
      const now = new Date();
      const badge = document.getElementById('heartbeatBadge');
      const value = document.getElementById('heartbeatValue');
      const detail = document.getElementById('heartbeatDetail');
      badge.textContent = 'Conectado';
      badge.className = 'badge';
      value.textContent = 'En línea';
      detail.textContent = `Último heartbeat: ${formatTime(now)} · ${payload || 'online'}`;

    }

    const eventSource = new EventSource('/api/v1/eventos');

    eventSource.onopen = () => {
      document.getElementById('streamDot').className = 'dot';
      document.getElementById('streamState').textContent = 'SSE conectado';
    };

    eventSource.onerror = () => {
      document.getElementById('streamDot').className = 'dot offline';
      document.getElementById('streamState').textContent = 'SSE desconectado';
    };

    eventSource.onmessage = event => {
      const message = JSON.parse(event.data);
      const topic = message.topic || '';
      const payload = parsePayload(message.datos);
      setEspId(topic);

      const now = message.hora ? new Date(message.hora) : new Date();

      if (topic.includes('/heartbeat/')) {
        registerHeartbeat(topic, payload);
      }

      if (topic.includes('/touch/')) {
        const touched = typeof payload === 'object'
          ? payload.tocado ?? payload.touch ?? payload.active
          : payload;
        const active = touched === true || touched === 1 || String(touched).toLowerCase() === 'tocado';
        const badge = document.getElementById('touchBadge');
        const value = document.getElementById('touchValue');
        const detail = document.getElementById('touchDetail');
        badge.textContent = active ? 'Detectado' : 'Sin tocar';
        badge.className = `badge ${active ? '' : 'warning'}`;
        value.textContent = active ? 'Pin tocado' : 'Pin sin tocar';
        if (active) {
          document.getElementById('eventTime').textContent = formatTime(now);
          document.getElementById('eventDetail').textContent = `Pulsación recibida de ESP32 ${state.espId}`;
          detail.textContent = `Presionado a las ${formatTime(now)}`;
        }
      }

      if (topic.includes('/cerradura/')) {
        const cerradura = typeof payload === 'object'
          ? payload.cerradura ?? payload.estado
          : payload;
        const blocked = String(cerradura).toLowerCase().includes('bloque');
        const badge = document.getElementById('lockBadge');
        badge.textContent = blocked ? 'Bloqueada' : 'Desbloqueada';
        badge.className = `badge ${blocked ? 'danger' : ''}`;
        document.getElementById('lockLabel').textContent = 'Estado reportado de la cerradura';
        document.getElementById('lockValue').textContent = blocked ? 'Bloqueada' : 'Desbloqueada';
        document.getElementById('lockDetail').textContent =
          `Último cambio: ${formatTime(now)}`;
      }
    };

    loadConfiguration();
    setInterval(loadConfiguration, 5000);
  </script>
</body>
</html>
""", "text/html; charset=utf-8");
}