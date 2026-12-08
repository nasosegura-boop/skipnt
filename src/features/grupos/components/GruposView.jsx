import { useEffect, useState } from 'react'
import { api } from '../../../shared/services/apiClient.js'
import { ClayCard, EntityClayCard } from '../../../shared/components/ClayCards.jsx'
import { StatusBadge } from '../../../shared/components/StatusBadge.jsx'

const weekdays = {
  Sunday: 'Domingo',
  Monday: 'Lunes',
  Tuesday: 'Martes',
  Wednesday: 'Miércoles',
  Thursday: 'Jueves',
  Friday: 'Viernes',
  Saturday: 'Sábado',
}

function formatTime(value) {
  return value?.slice(0, 5) ?? '—'
}

function formatDay(value) {
  return weekdays[value] ?? value ?? 'Día sin definir'
}

export function GruposView({ role = 'docente', numControl }) {
  const [classes, setClasses] = useState([])
  const [selectedId, setSelectedId] = useState(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')

  useEffect(() => {
    let active = true
    setLoading(true)
    setLoadError('')

    api.getClasses()
      .then((allClasses) => {
        const assignedClasses = role === 'admin'
          ? allClasses
          : allClasses.filter((item) => Number(item.num_Docente) === Number(numControl))
        if (!active) return
        setClasses(assignedClasses)
        setSelectedId(assignedClasses[0]?.clave ?? null)
      })
      .catch((error) => {
        if (!active) return
        setClasses([])
        setSelectedId(null)
        setLoadError(error.message)
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => { active = false }
  }, [numControl, role])

  const selectedClass = classes.find((item) => item.clave === selectedId) ?? classes[0]
  const assignedCount = loading ? '…' : classes.length

  return (
    <div className="view-stack">
      <div className="page-heading">
        <div>
          <span className="section-eyebrow">ORGANIZACIÓN ACADÉMICA</span>
          <h1>{role === 'admin' ? 'Grupos' : 'Mis grupos'}</h1>
          <p>Consulta las clases asignadas, sus horarios y reglas de acceso.</p>
        </div>
        <span className="count-chip">{assignedCount} grupos asignados</span>
      </div>

      {loadError && <p className="api-error" role="alert">{loadError}</p>}
      {loading && <p role="status">Cargando grupos asignados…</p>}
      {!loading && !loadError && classes.length === 0 && (
        <ClayCard>
          <p className="groups-empty">
            {role === 'admin'
              ? 'Aún no hay clases registradas.'
              : 'No tienes grupos asignados. Un administrador puede asignarte una clase desde Clases y horarios.'}
          </p>
        </ClayCard>
      )}

      {classes.length > 0 && <>
        <div className="entity-grid group-grid">
          {classes.map((item) => (
            <EntityClayCard
              key={item.clave}
              title={item.nombre}
              subtitle={`${item.carrera} · ${item.aula || 'Sin aula'} · ${formatDay(item.diaSemana)} · ${formatTime(item.horaInicio)}–${formatTime(item.horaFinal)}`}
              selected={selectedId === item.clave}
              onSelect={() => setSelectedId(item.clave)}
              metaItems={[
                ['Clave', item.clave],
                ['Docente', item.num_Docente],
                ['Dispositivo', `ESP-${item.esp_Dispositivo}`],
              ]}
              statusBadge={{ status: item.bloqueo ? 'Bloqueo activo' : 'Acceso libre' }}
            />
          ))}
        </div>

        {selectedClass && <ClayCard className="group-detail-card">
          <div className="detail-title">
            <div>
              <span className="section-eyebrow">DETALLE DEL GRUPO</span>
              <h2>{selectedClass.nombre}</h2>
              <p>{selectedClass.clave} <span>·</span> {selectedClass.carrera} <span>·</span> {selectedClass.aula || 'Sin aula'}</p>
            </div>
          </div>
          <div className="settings-grid">
            <div className="setting-card">
              <span>Horario asignado</span>
              <strong>{formatDay(selectedClass.diaSemana)}</strong>
              <small>{formatTime(selectedClass.horaInicio)}–{formatTime(selectedClass.horaFinal)}</small>
            </div>
            <div className="setting-card">
              <span>Tolerancia de llegada</span>
              <strong>{selectedClass.toleranciaLlegadaMin ?? 10} min</strong>
              <small>Configurada para la clase</small>
            </div>
            <div className="setting-card">
              <span>Acceso de puerta</span>
              <strong><StatusBadge status={selectedClass.bloqueo ? 'Bloqueo activo' : 'Acceso libre'} /></strong>
              <small>Estado configurado</small>
            </div>
            <div className="setting-card">
              <span>Dispositivo asociado</span>
              <strong>ESP-{selectedClass.esp_Dispositivo}</strong>
              <small>{selectedClass.aula || 'Sin aula asignada'}</small>
            </div>
          </div>
        </ClayCard>}
      </>}
    </div>
  )
}