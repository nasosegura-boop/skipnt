import { useEffect, useState } from 'react'
import { api } from '../../../shared/services/apiClient.js'
import { JustificarAlumnoCard } from './JustificarAlumnoCard.jsx'

export function JustificacionesView() {
  const [classes, setClasses] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    api.getClasses()
      .then((items) => {
        if (active) setClasses(items)
      })
      .catch((requestError) => {
        if (active) setError(requestError.message)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [])

  return (
    <div className="view-stack">
      <div className="page-heading">
        <div>
          <span className="section-eyebrow">ASISTENCIA</span>
          <h1>Justificaciones</h1>
          <p>Registra el motivo de ausencia de un alumno en tus clases asignadas.</p>
        </div>
      </div>
      {loading && <p role="status">Consultando tus clases…</p>}
      {error && <p className="api-error" role="alert">{error}</p>}
      {!loading && !error && <JustificarAlumnoCard classes={classes} />}
    </div>
  )
}
