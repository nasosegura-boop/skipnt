import { useState } from 'react'
import { ClayCard } from '../../../shared/components/ClayCards.jsx'

const dateFormatter = new Intl.DateTimeFormat('es-MX', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
})

export function CalendarDayDetails({ selectedDate, schedule, validatedCount, pendingCount }) {
  const [validated, setValidated] = useState(false)
  return (
    <div className="view-stack">
      <ClayCard className="validation-card">
        <span className="section-eyebrow">FECHA SELECCIONADA</span>
        <h3>{dateFormatter.format(selectedDate)}</h3>
        <p className="muted-copy">Clases programadas para este día.</p>
        {schedule.length > 0
          ? schedule.map((item) => (
            <div className="schedule-item" key={`${item.time}-${item.group}`}>
              <span className="schedule-time">{item.time}</span>
              <span><strong>{item.group} · {item.className}</strong><small>{item.room}</small></span>
              <i className="status-dot dot-warning" />
            </div>
          ))
          : <p className="calendar-empty-schedule">No hay clases de ejemplo para esta fecha.</p>}
        <button type="button" className="button-primary validation-button" disabled={validated || schedule.length === 0} onClick={() => setValidated(true)}>
          {validated ? 'Asistencia validada' : 'Validar mi asistencia del día'}
        </button>
        {validated && <p className="disabled-hint">Validación registrada en esta sesión.</p>}
      </ClayCard>
      <ClayCard className="calendar-summary">
        <span className="section-eyebrow">RESUMEN DEL MES</span>
        <div><strong>{validatedCount}</strong><span>Días validados</span><strong>{pendingCount}</strong><span>Pendientes</span></div>
      </ClayCard>
    </div>
  )
}
