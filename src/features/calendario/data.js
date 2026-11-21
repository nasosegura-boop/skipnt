export const calendarRecords = {
  '2026-11-02': { status: 'validada', className: 'Matemáticas III' },
  '2026-11-04': { status: 'validada', className: 'Álgebra Lineal' },
  '2026-11-06': { status: 'validada', className: 'Matemáticas III' },
  '2026-11-09': { status: 'validada', className: 'Matemáticas III' },
  '2026-11-11': { status: 'validada', className: 'Álgebra Lineal' },
  '2026-11-13': { status: 'validada', className: 'Matemáticas III' },
  '2026-11-16': { status: 'validada', className: 'Matemáticas III' },
  '2026-11-17': { status: 'pendiente', className: 'Matemáticas III' },
  '2026-11-18': { status: 'pendiente', className: 'Álgebra Lineal' },
}

export const classSchedules = {
  '2026-11-17': [
    { time: '10:00', group: '3°B', className: 'Matemáticas III', room: 'Aula A-3' },
    { time: '11:00', group: '2°A', className: 'Álgebra Lineal', room: 'Aula B-1' },
  ],
}

export function getCalendarDateKey(date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function getCalendarMonthCounts(date) {
  return Object.entries(calendarRecords).reduce((count, [dateKey, record]) => {
    const [year, month] = dateKey.split('-').map(Number)
    if (year === date.getFullYear() && month === date.getMonth() + 1) {
      if (record.status === 'validada') count.validated += 1
      if (record.status === 'pendiente') count.pending += 1
    }
    return count
  }, { validated: 0, pending: 0 })
}
