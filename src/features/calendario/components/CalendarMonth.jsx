import { ClayCard } from '../../../shared/components/ClayCards.jsx'
import { calendarRecords, getCalendarDateKey, getCalendarMonthCounts } from '../data.js'

const weekdays = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']
const monthFormatter = new Intl.DateTimeFormat('es-MX', { month: 'long', year: 'numeric' })

function getMonthDates(monthDate) {
  const year = monthDate.getFullYear()
  const month = monthDate.getMonth()
  const firstDay = new Date(year, month, 1)
  const offset = (firstDay.getDay() + 6) % 7
  const daysInMonth = new Date(year, month + 1, 0).getDate()

  return [
    ...Array.from({ length: offset }, () => null),
    ...Array.from({ length: daysInMonth }, (_, index) => new Date(year, month, index + 1)),
  ]
}

export function CalendarMonth({ monthDate, selectedDate, onSelectDate, onChangeMonth }) {
  const monthDates = getMonthDates(monthDate)
  const records = getCalendarMonthCounts(monthDate)

  return (
    <ClayCard className="calendar-card">
      <div className="calendar-header">
        <div><span className="section-eyebrow">CALENDARIO ESCOLAR</span><h2>{monthFormatter.format(monthDate)}</h2></div>
        <div className="calendar-arrows">
          <button type="button" aria-label="Mes anterior" onClick={() => onChangeMonth(-1)}>‹</button>
          <button type="button" aria-label="Mes siguiente" onClick={() => onChangeMonth(1)}>›</button>
        </div>
      </div>
      <div className="calendar-grid calendar-weekdays">{weekdays.map((day) => <span key={day}>{day}</span>)}</div>
      <div className="calendar-grid">
        {monthDates.map((date, index) => {
          if (!date) return <span key={`empty-${index}`} className="calendar-day-empty" aria-hidden="true" />

          const dateKey = getCalendarDateKey(date)
          const record = calendarRecords[dateKey]
          const isWeekend = date.getDay() === 0 || date.getDay() === 6
          const status = record?.status ?? (isWeekend ? 'inhabil' : null)
          const isSelected = getCalendarDateKey(selectedDate) === dateKey

          return (
            <button
              key={dateKey}
              type="button"
              aria-pressed={isSelected}
              aria-label={`${date.getDate()}${record?.className ? `, ${record.className}` : ''}${status ? `, ${status}` : ''}`}
              className={`calendar-day${status ? ` day-${status}` : ''}${isSelected ? ' day-selected' : ''}`}
              onClick={() => onSelectDate(date)}
            >
              <span className="calendar-number">{date.getDate()}</span>
              {record?.className && <span className="calendar-class">{record.className}</span>}
              {status === 'validada' && <span className="day-mark">✓</span>}
              {status === 'inhabil' && <span className="calendar-tag">Sin clase</span>}
              {status === 'pendiente' && <span className="calendar-tag">Pendiente</span>}
            </button>
          )
        })}
      </div>
      <div className="calendar-legend">
        <span><i className="legend-dot dot-good" />Validada</span>
        <span><i className="legend-dot dot-warning" />Pendiente</span>
        <span><i className="legend-dot dot-justified" />Día inhábil</span>
        <span className="calendar-month-count">{records.validated} validadas · {records.pending} pendientes</span>
      </div>
    </ClayCard>
  )
}
