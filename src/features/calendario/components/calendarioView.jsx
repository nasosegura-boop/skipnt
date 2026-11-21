import { useState } from 'react'
import { CalendarDayDetails } from './CalendarDayDetails.jsx'
import { CalendarMonth } from './CalendarMonth.jsx'
import { classSchedules, getCalendarDateKey, getCalendarMonthCounts } from '../data.js'

export function CalendarioView() {
  const [selectedDate, setSelectedDate] = useState(() => new Date())
  const monthDate = new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1)
  const selectedDateKey = getCalendarDateKey(selectedDate)
  const selectedMonth = selectedDate.getMonth()
  const selectedYear = selectedDate.getFullYear()
  const monthCounts = getCalendarMonthCounts(monthDate)
  const cycleStart = selectedMonth >= 8 ? selectedYear : selectedYear - 1

  function changeMonth(offset) {
    setSelectedDate(new Date(selectedYear, selectedMonth + offset, 1))
  }

  return (
    <div className="view-stack">
      <div className="page-heading">
        <div><span className="section-eyebrow">ASISTENCIA DOCENTE</span><h1>Calendario de validación</h1><p>Consulta los días lectivos y el estado de validación de asistencia.</p></div>
        <span className="count-chip">Ciclo {cycleStart}–{cycleStart + 1}</span>
      </div>
      <div className="calendar-layout">
        <CalendarMonth
          monthDate={monthDate}
          selectedDate={selectedDate}
          onSelectDate={setSelectedDate}
          onChangeMonth={changeMonth}
        />
        <CalendarDayDetails
          selectedDate={selectedDate}
          schedule={classSchedules[selectedDateKey] ?? []}
          validatedCount={monthCounts.validated}
          pendingCount={monthCounts.pending}
        />
      </div>
    </div>
  )
}
