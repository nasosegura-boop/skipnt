import { useEffect, useState } from 'react'
import { API_BASE_URL, api } from '../../../shared/services/apiClient.js'
import { ClayCard } from '../../../shared/components/ClayCards.jsx'

const MAX_FINGERPRINTS = 5

export function FingerPrintCaptureCard({ numControl, enabled = true, title = 'Captura de huella' }) {
  const [fingerprints, setFingerprints] = useState([])
  const [devices, setDevices] = useState([])
  const [espId, setEspId] = useState('')
  const [loading, setLoading] = useState(true)
  const [pending, setPending] = useState(false)
  const [baselineCount, setBaselineCount] = useState(0)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [passStates, setPassStates] = useState(['waiting', 'waiting', 'waiting'])
  const [progressMessage, setProgressMessage] = useState('')

  useEffect(() => {
    let cancelled = false
    let timer
    async function refreshDevices() {
      try {
        const nextDevices = await api.getDevices()
        if (cancelled) return
        setDevices(nextDevices)
        setEspId((current) => {
          const currentIsOnline = nextDevices.some((device) => String(device.espID) === current && device.estadoDispositivo === 'Activo')
          const firstOnline = nextDevices.find((device) => device.estadoDispositivo === 'Activo')
          return currentIsOnline ? current : String(firstOnline?.espID ?? '')
        })
        setError('')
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
    let cancelled = false
    setLoading(Boolean(numControl))
    if (!numControl) {
      setFingerprints([])
      return () => { cancelled = true }
    }
    api.getFingerprints(numControl).then((nextFingerprints) => {
      if (!cancelled) setFingerprints(nextFingerprints)
    }).catch((requestError) => {
      if (!cancelled) setError(requestError.message)
    }).finally(() => {
      if (!cancelled) setLoading(false)
    })
    return () => { cancelled = true }
  }, [numControl])

  useEffect(() => {
    if (!pending || !numControl) return undefined
    let cancelled = false
    let timer
    const deadline = Date.now() + 120_000

    async function checkEnrollment() {
      try {
        const latest = await api.getFingerprints(numControl)
        if (cancelled) return
        if (latest.length > baselineCount) {
          setFingerprints(latest)
          setPending(false)
          setMessage('Huella confirmada y guardada en la API.')
          return
        }
        if (Date.now() >= deadline) {
          setPending(false)
          setMessage('No se recibió confirmación del ESP32. Verifica el sensor y vuelve a intentarlo.')
          return
        }
        timer = setTimeout(checkEnrollment, 3000)
      } catch (requestError) {
        if (cancelled) return
        setPending(false)
        setError(requestError.message)
      }
    }

    timer = setTimeout(checkEnrollment, 3000)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [pending, numControl, baselineCount])

  useEffect(() => {
    if (!pending || !numControl || !espId) return undefined

    const events = new EventSource(`${API_BASE_URL}/eventos`, { withCredentials: true })
    events.onmessage = (event) => {
      let envelope
      let progress
      try {
        envelope = JSON.parse(event.data)
        if (envelope.topic !== `skipnt/enrolamiento/${espId}`) return
        progress = JSON.parse(envelope.datos)
      } catch (requestError) {
        console.error('No se pudo interpretar el progreso de enrolamiento recibido.', requestError)
        return
      }

      if (String(progress.numControl) !== String(numControl)) return

      const step = Number(progress.paso)
      const state = progress.estado
      setProgressMessage(progress.mensaje ?? '')
      setPassStates((current) => current.map((pass, index) => {
        if (state === 'confirmada') return 'complete'
        if (index < step - 1) return 'complete'
        if (index === step - 1) {
          if (state === 'error') return 'error'
          if (state === 'retirar' || state === 'verificando') return 'complete'
          return 'active'
        }
        return pass
      }))

      if (state === 'error') {
        setPending(false)
        setError(progress.mensaje || 'El ESP32 no pudo completar el enrolamiento.')
      } else if (state === 'confirmada') {
        setPending(false)
        setMessage(progress.mensaje || 'Huella confirmada y guardada en la API.')
        api.getFingerprints(numControl).then(setFingerprints).catch((requestError) => setError(requestError.message))
      }
    }

    return () => events.close()
  }, [pending, espId, numControl])

  async function requestEnrollment() {
    setError('')
    setMessage('')
    setProgressMessage('')
    setPassStates(['waiting', 'waiting', 'waiting'])
    setBaselineCount(fingerprints.length)
    setPending(true)
    try {
      await api.requestFingerprintEnrollment(espId, numControl)
      setMessage('Solicitud enviada. Sigue las instrucciones del sensor para completar las tres pasadas.')
    } catch (requestError) {
      setPending(false)
      setError(requestError.message)
    }
  }

  const availableDevices = devices.filter((device) => device.estadoDispositivo === 'Activo')
  const full = fingerprints.length >= MAX_FINGERPRINTS
  const buttonDisabled = !enabled || !numControl || !espId || loading || pending || full || availableDevices.length === 0

  return (
    <ClayCard className="fingerprint-card">
      <span className="section-eyebrow">MÓDULO BIOMÉTRICO ESP32</span>
      <div className="fingerprint-illustration" aria-hidden="true">⌁</div>
      <h2>{title}</h2>
      <p>La API enviará la solicitud por MQTT. El ESP32 solicitará tres pasadas y confirmará el registro tras validar la última.</p>
      <label className="fingerprint-device">
        Dispositivo
        <select aria-label="Dispositivo ESP32" value={espId} onChange={(event) => setEspId(event.target.value)} disabled={loading || pending}>
          <option value="">Selecciona un ESP32 conectado</option>
          {availableDevices.map((device) => <option key={device.espID} value={device.espID}>ESP-{device.espID} · {device.ubicacion}</option>)}
        </select>
      </label>
      <div className="fingerprint-progress"><span>Huellas registradas</span><strong>{fingerprints.length} / {MAX_FINGERPRINTS}</strong></div>
      <div className="progress-track"><span style={{ width: `${Math.min(100, (fingerprints.length / MAX_FINGERPRINTS) * 100)}%` }} /></div>
      <div className="capture-steps">{Array.from({ length: MAX_FINGERPRINTS }, (_, index) => <span key={index} className={index < fingerprints.length ? 'capture-active' : ''}>{index + 1}ª toma</span>)}</div>
      {(pending || progressMessage) && (
        <div className="enrollment-passes" aria-live="polite">
          <div className="enrollment-passes-heading">Pasadas de enrolamiento</div>
          <div className="enrollment-pass-list">
            {passStates.map((state, index) => (
              <span className={`enrollment-pass enrollment-pass-${state}`} key={index}>
                {index + 1}. {state === 'complete' ? 'Lista' : state === 'active' ? 'En curso' : state === 'error' ? 'Error' : 'Pendiente'}
              </span>
            ))}
          </div>
          {progressMessage && <p className="enrollment-progress-message">{progressMessage}</p>}
        </div>
      )}
      <button className="button-primary capture-button" type="button" disabled={buttonDisabled} onClick={requestEnrollment}>
        {pending ? 'Esperando al ESP32…' : full ? 'Máximo de 5 huellas' : `Registrar huella (${fingerprints.length + 1}/${MAX_FINGERPRINTS})`}
      </button>
      {loading && <p role="status">Consultando huellas y dispositivos…</p>}
      {!loading && availableDevices.length === 0 && <p role="status">No hay dispositivos ESP32 conectados disponibles.</p>}
      {message && <p className="fingerprint-message" role="status">{message}</p>}
      {error && <p className="api-error" role="alert">{error}</p>}
    </ClayCard>
  )
}
