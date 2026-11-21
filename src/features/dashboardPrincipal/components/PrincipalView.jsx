import { useMemo, useState } from 'react'
import { createColumnHelper } from '@tanstack/react-table'
import { activeClasses, students } from '../../../shared/data/mockData.js'
import { ClayCard, MetricClayCard } from '../../../shared/components/ClayCards.jsx'
import { TanStackTable } from '../../../shared/components/TanStackTable.jsx'
import { StatusBadge } from '../../../shared/components/StatusBadge.jsx'
import { ClasesJustoAhora } from './ClasesJustoAhora.jsx'

const column = createColumnHelper()
const attendanceColumns = [
  column.accessor('nombre', { header: 'Nombre', cell: (info) => `${info.getValue()} ${info.row.original.apellido}` }),
  column.accessor('grupo', { header: 'Grupo' }),
  column.accessor('calificacion', { header: 'Calificación', cell: (info) => info.getValue().toFixed(1) }),
  column.accessor('asistencias', { header: 'Asistencias' }),
  column.accessor('retardos', { header: 'Retardos' }),
  column.accessor('estado', { header: 'Estado', cell: (info) => <StatusBadge status={info.getValue()} /> }),
  column.accessor('hoy', { header: 'Hoy', cell: (info) => <StatusBadge status={info.getValue()} /> }),
]

export function PrincipalView() {
  const [nameFilter, setNameFilter] = useState('')
  const [stateFilter, setStateFilter] = useState('')
  const [moreFilters, setMoreFilters] = useState(false)
  const [groupFilter, setGroupFilter] = useState('')
  const filteredStudents = students.filter((student) => {
    const fullName = `${student.nombre} ${student.apellido}`.toLowerCase()
    return fullName.includes(nameFilter.toLowerCase())
      && (!stateFilter || student.hoy === stateFilter)
      && (!groupFilter || student.grupo === groupFilter)
  })
  const metrics = useMemo(() => [
    { title: 'Presentes', value: '24 / 32', note: '75% del grupo', status: 'good', icon: '✓' },
    { title: 'Retardos', value: '3', note: 'En el día', status: 'warning', icon: '◷' },
    { title: 'Faltas', value: '4', note: 'En el día', status: 'bad', icon: '×' },
    { title: 'Justificados', value: '1', note: 'En el día', status: 'justified', icon: '↗' },
  ], [])
  return (
    <div className="view-stack">
      <section className="welcome-banner">
        <div><span className="banner-eyebrow">MARTES, 17 DE NOVIEMBRE · BLOQUE MATUTINO</span><h1>Dashborad</h1><p>Resumen de asistencia y actividad de tus grupos.</p></div>
        <div className="connected-chip"><span className="status-dot dot-good" /><span><strong>Puerta A-3 conectada</strong><small>ESP32 · Sincronizado</small></span></div>
      </section>
      <section className="metrics-grid">{metrics.map((metric) => <MetricClayCard key={metric.title} {...metric} />)}</section>
      <section className="dashboard-lower">
        <ClasesJustoAhora />
        <ClayCard className="attendance-card">
          <div className="section-heading table-heading">
            <div><h2>Asistencia del grupo</h2><p>Registro de hoy · {students.length} alumnos de muestra</p></div>
            <span className="group-select-static">3°B · Matemáticas III <span>⌄</span></span>
          </div>
          <div className="filter-toolbar">
            <span className="filter-label">Filtrar por</span>
            <input aria-label="Filtrar por nombre" placeholder="Nombre" value={nameFilter} onChange={(event) => setNameFilter(event.target.value)} />
            <select aria-label="Filtrar por estado" value={stateFilter} onChange={(event) => setStateFilter(event.target.value)}><option value="">Estado</option><option>Asistencia</option><option>Retardo</option><option>Falta</option><option>Justificado</option></select>
            <button type="button" className="button-quiet" onClick={() => setMoreFilters((current) => !current)}>Más filtros</button>
            {moreFilters && <select aria-label="Filtrar por grupo" value={groupFilter} onChange={(event) => setGroupFilter(event.target.value)}><option value="">Todos los grupos</option><option value="3°B">3°B</option><option value="2°A">2°A</option></select>}
          </div>
          <TanStackTable data={filteredStudents} columns={attendanceColumns} />
          <div className="table-foot"><span>Mostrando {filteredStudents.length} registros de ejemplo</span><span className="pagination-static">Página 1 de 1&nbsp;&nbsp; ‹ &nbsp;›</span></div>
        </ClayCard>
      </section>
      <span className="sr-only">{activeClasses.length} clases activas</span>
    </div>
  )
}