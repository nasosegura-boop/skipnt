import { ClayCard } from '../../../shared/components/ClayCards.jsx'

const days = [
  { day: 26, month: 'OCT', outside: true }, { day: 27, month: 'OCT', outside: true }, { day: 28, month: 'OCT', outside: true }, { day: 29, month: 'OCT', outside: true }, { day: 30, month: 'OCT', outside: true }, { day: 31, month: 'OCT', outside: true }, { day: 1, status: 'inhabil' },
  { day: 2, status: 'validada', className: 'Matemáticas III' }, { day: 3 }, { day: 4, status: 'validada', className: 'Álgebra Lineal' }, { day: 5 }, { day: 6, status: 'validada', className: 'Matemáticas III' }, { day: 7, status: 'inhabil' }, { day: 8, status: 'inhabil' },
  { day: 9, status: 'validada', className: 'Matemáticas III' }, { day: 10 }, { day: 11, status: 'validada', className: 'Álgebra Lineal' }, { day: 12 }, { day: 13, status: 'validada', className: 'Matemáticas III' }, { day: 14, status: 'inhabil' }, { day: 15, status: 'inhabil' },
  { day: 16, status: 'validada', className: 'Matemáticas III' }, { day: 17, status: 'pendiente', className: 'Matemáticas III' }, { day: 18, status: 'pendiente', className: 'Álgebra Lineal' }, { day: 19, className: 'Matemáticas III' }, { day: 20, className: 'Matemáticas III' }, { day: 21, status: 'inhabil' }, { day: 22, status: 'inhabil' },
  { day: 23, className: 'Matemáticas III' }, { day: 24 }, { day: 25 }, { day: 26 }, { day: 27 }, { day: 28, status: 'inhabil' }, { day: 29, status: 'inhabil' },
  { day: 30 }, { day: 1, month: 'DIC', outside: true }, { day: 2, month: 'DIC', outside: true }, { day: 3, month: 'DIC', outside: true }, { day: 4, month: 'DIC', outside: true }, { day: 5, month: 'DIC', outside: true }, { day: 6, month: 'DIC', outside: true },
]

export function CalendarioView() {
  return (
    <div className="view-stack">
      <div className="page-heading"><div><span className="section-eyebrow">ASISTENCIA DOCENTE</span><h1>Calendario de validación</h1><p>Vista de referencia de días lectivos y validación de asistencia.</p></div><span className="count-chip">Ciclo 2026–2027</span></div>
      <div className="calendar-layout">
        <ClayCard className="calendar-card">
          <div className="calendar-header"><div><span className="section-eyebrow">CALENDARIO ESCOLAR</span><h2>Noviembre 2026</h2></div><div className="calendar-arrows"><button disabled type="button" aria-label="Mes anterior">‹</button><button disabled type="button" aria-label="Mes siguiente">›</button></div></div>
          <div className="calendar-grid calendar-weekdays">{['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'].map((day) => <span key={day}>{day}</span>)}</div>
          <div className="calendar-grid">{days.map((item, index) => <div key={`${item.month ?? 'NOV'}-${item.day}-${index}`} className={`calendar-day${item.outside ? ' day-outside' : ''}${item.status ? ` day-${item.status}` : ''}`}>
            <span className="calendar-number">{item.day}{item.month && <small>{item.month}</small>}</span>
            {item.className && <span className="calendar-class">{item.className}</span>}
            {item.status === 'validada' && <span className="day-mark">✓</span>}
            {item.status === 'inhabil' && <span className="calendar-tag">Sin clase</span>}
            {item.status === 'pendiente' && <span className="calendar-tag">Pendiente</span>}
          </div>)}</div>
          <div className="calendar-legend"><span><i className="legend-dot dot-good" />Validada</span><span><i className="legend-dot dot-warning" />Pendiente</span><span><i className="legend-dot dot-justified" />Día inhábil</span></div>
        </ClayCard>
        <div className="view-stack">
          <ClayCard className="validation-card">
            <span className="section-eyebrow">FECHA SELECCIONADA</span><h3>Martes, 17 de noviembre</h3><p className="muted-copy">Clases programadas para este día.</p>
            <div className="schedule-item"><span className="schedule-time">10:00</span><span><strong>3°B · Matemáticas III</strong><small>Aula A-3</small></span><i className="status-dot dot-warning" /></div>
            <div className="schedule-item"><span className="schedule-time">11:00</span><span><strong>2°A · Álgebra Lineal</strong><small>Aula B-1</small></span><i className="status-dot dot-warning" /></div>
            <button type="button" className="button-primary validation-button" disabled>Validar mi asistencia del día</button>
            <p className="disabled-hint">Acciones deshabilitadas en este prototipo visual.</p>
          </ClayCard>
          <ClayCard className="calendar-summary"><span className="section-eyebrow">RESUMEN DEL MES</span><div><strong>8</strong><span>Días validados</span><strong>2</strong><span>Pendientes</span></div></ClayCard>
        </div>
      </div>
    </div>
  )
}