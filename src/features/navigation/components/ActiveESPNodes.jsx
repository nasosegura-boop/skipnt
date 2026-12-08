import { useEffect, useState } from 'react'
import { API_BASE_URL, api } from '../../../shared/services/apiClient.js'

function formatTime(value) {
  if (!value) return ''
  return new Intl.DateTimeFormat('es-MX', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(new Date(value))
}

export function ActiveESPNodes() {
  const [devices, setDevices] = useState([])
  const [error, setError] = useState('')
  const [touchActivity, setTouchActivity] = useState({})
  const [outputStatus, setOutputStatus] = useState({})
  const [eventsConnected, setEventsConnected] = useState(null)

  useEffect(() => {
    let cancelled = false
    let timer
    async function refreshDevices() {
      try {
        const nextDevices = await api.getDevices()
        if (!cancelled) {
          setDevices(nextDevices)
          setError('')
        }
      } catch (requestError) {
        if (!cancelled) setError(requestError.message)
      } finally {
        if (!cancelled) timer = setTimeout(refreshDevices, 5000)
      }
    }
    refreshDevices()
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [])

  useEffect(() => {
    const eventSource = new EventSource(`${API_BASE_URL}/eventos`, { withCredentials: true })

    eventSource.onopen = () => setEventsConnected(true)
    eventSource.onerror = () => setEventsConnected(false)
    eventSource.onmessage = (event) => {
      try {
        const message = JSON.parse(event.data)
        const topic = message.topic ?? ''
        const touchMatch = /^skipnt\/touch\/(\d+)$/.exec(topic)
        const outputMatch = /^skipnt\/cerradura\/(\d+)$/.exec(topic)
        if (!touchMatch && !outputMatch) return

        const payload = typeof message.datos === 'string'
          ? JSON.parse(message.datos)
          : message.datos
        const receivedAt = message.hora ?? new Date().toISOString()
        if (touchMatch) {
          if (typeof payload?.tocado !== 'boolean') return
          const espId = Number(touchMatch[1])
          setTouchActivity((current) => ({
            ...current,
            [espId]: {
              touched: payload.tocado,
              lastPressedAt: payload.tocado
                ? receivedAt
                : current[espId]?.lastPressedAt ?? null,
            },
          }))
          return
        }

        if (payload?.pin !== 18 || !['HIGH', 'LOW'].includes(payload.estado)) return
        const espId = Number(outputMatch[1])
        setOutputStatus((current) => ({
          ...current,
          [espId]: { state: payload.estado, receivedAt },
        }))
      } catch (eventError) {
        console.error('No se pudo interpretar un evento del ESP32.', eventError)
      }
    }

    return () => eventSource.close()
  }, [])

  const onlineCount = devices.filter((device) => device.estadoDispositivo === 'Activo').length

  return (
    <section className="nodes-panel">
      <div className="nodes-title"><span>Dispositivos ESP32</span><span className="nodes-online">{onlineCount} en línea</span></div>
      {eventsConnected === false && <small className="node-events-status" role="status">Actividad en vivo desconectada</small>}
      {devices.map((device) => {
        const online = device.estadoDispositivo === 'Activo'
        const activity = touchActivity[device.espID]
        const output = outputStatus[device.espID]
        return (
          <div className="node-row" key={device.espID}>
            <span className="node-status"><i className={`status-dot ${online ? 'dot-good' : 'dot-warning'}`} /></span>
            <div className="node-info"><strong>{device.ubicacion || `ESP-${device.espID}`}</strong><small>ESP-{device.espID} · {online ? 'Conectado' : 'Sin actividad reciente'}</small>
              <span className="battery-track"><i style={{ width: online ? '100%' : '0%' }} /></span>
              <div className="node-activity">
                <span>Panel táctil: {activity ? (activity.touched ? 'Presionado' : 'Libre') : 'Sin actividad registrada'}</span>
                <small>
                  {activity?.lastPressedAt
                    ? `Última presión: ${formatTime(activity.lastPressedAt)}`
                    : 'Sin presión registrada'}
                </small>
                <span>GPIO 18: {output?.state ?? 'Sin estado recibido'}</span>
                <small>
                  {output?.receivedAt
                    ? `Último reporte: ${formatTime(output.receivedAt)}`
                    : 'Sin reporte de salida'}
                </small>
              </div>
            </div>
          </div>
        )
      })}
      {!devices.length && !error && <small role="status">No hay dispositivos registrados.</small>}
      {error && <small className="api-error" role="alert">{error}</small>}
    </section>
  )
}