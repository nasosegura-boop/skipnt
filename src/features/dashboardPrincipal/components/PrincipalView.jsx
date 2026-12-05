import { useEffect, useMemo, useState } from 'react'
import { createColumnHelper } from '@tanstack/react-table'
import { activeClasses } from '../../../shared/data/mockData.js'
import { api } from '../../../shared/services/apiClient.js'
import { ClayCard, MetricClayCard } from '../../../shared/components/ClayCards.jsx'
import { TanStackTable } from '../../../shared/components/TanStackTable.jsx'
import { StatusBadge } from '../../../shared/components/StatusBadge.jsx'
import { ClasesJustoAhora } from './ClasesJustoAhora.jsx'

const column = createColumnHelper()
const attendanceColumns = [
  column.accessor('numControl', { header: 'No. de control' }),
  column.accessor('codigoClase', { header: 'Clase' }),
  column.accessor('horaLlegada', { header: 'Hora', cell: (info) => new Date(info.getValue()).toLocaleTimeString() }),
  column.accessor('estadoAsistencia', { header: 'Estado', cell: (info) => <StatusBadge status={info.getValue()} /> }),
]

export function PrincipalView() {
  const [attendance, setAttendance] = useState([])
  const [attendanceError, setAttendanceError] = useState('')
  const [attendanceLoading, setAttendanceLoading] = useState(true)
  const [nameFilter, setNameFilter] = useState('')
  const [stateFilter, setStateFilter] = useState('')
  const [moreFilters, setMoreFilters] = useState(false)
  const [groupFilter, setGroupFilter] = useState('')
  const filteredAttendance = attendance.filter((record) =>
    String(record.numControl).includes(nameFilter)
    && (!stateFilter || record.estadoAsistencia === stateFilter)
    && (!groupFilter || record.codigoClase === groupFilter)
  )

  useEffect(() => {
    let cancelled = false
    let timer
    async function refreshAttendance() {
      try {
        const records = await api.getRecentAttendance()
        if (!cancelled) {
          setAttendance(records)
          setAttendanceError('')
        }
      } catch (requestError) {
        if (!cancelled) setAttendanceError(requestError.message)
      } finally {
        if (!cancelled) {
          setAttendanceLoading(false)
          timer = setTimeout(refreshAttendance, 5000)
        }
      }
    }
    refreshAttendance()
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [])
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
        <div className="connected-chip"><span className="status-dot dot-good" /><span><strong>Asistencia desde API</strong><small>Registros recibidos por MQTT</small></span></div>
      </section>
      <section className="metrics-grid">{metrics.map((metric) => <MetricClayCard key={metric.title} {...metric} />)}</section>
      <section className="dashboard-lower">
        <ClasesJustoAhora />
        <ClayCard className="attendance-card">
          <div className="section-heading table-heading">
            <div><h2>Últimos accesos</h2><p>Eventos guardados por la API · actualización cada 5 s</p></div>
            <span className="count-chip">MQTT → API</span>
          </div>
          <div className="filter-toolbar">
            <span className="filter-label">Filtrar por</span>
            <input aria-label="Filtrar por número de control" placeholder="No. de control" value={nameFilter} onChange={(event) => setNameFilter(event.target.value)} />
            <select aria-label="Filtrar por estado" value={stateFilter} onChange={(event) => setStateFilter(event.target.value)}><option value="">Estado</option><option>Presente</option><option>Retardo</option><option>Falta</option><option>Justificada</option></select>
            <button type="button" className="button-quiet" onClick={() => setMoreFilters((current) => !current)}>Más filtros</button>
            {moreFilters && <input aria-label="Filtrar por clave de clase" placeholder="Clave de clase" value={groupFilter} onChange={(event) => setGroupFilter(event.target.value)} />}
          </div>
          {attendanceError && <p className="api-error" role="alert">{attendanceError}</p>}
          {attendanceLoading ? <p role="status">Consultando registros de asistencia…</p> : <TanStackTable data={filteredAttendance} columns={attendanceColumns} emptyMessage="La API aún no registra accesos." />}
          <div className="table-foot"><span>Mostrando {filteredAttendance.length} de {attendance.length} registros recientes</span><span className="pagination-static">Máximo 100</span></div>
        </ClayCard>
      </section>
      <span className="sr-only">{activeClasses.length} clases activas</span>
    </div>
  )
}