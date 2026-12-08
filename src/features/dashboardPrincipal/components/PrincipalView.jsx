import { useEffect, useMemo, useState } from 'react'
import { createColumnHelper } from '@tanstack/react-table'
import { api } from '../../../shared/services/apiClient.js'
import { ClayCard, MetricClayCard } from '../../../shared/components/ClayCards.jsx'
import { TanStackTable } from '../../../shared/components/TanStackTable.jsx'
import { StatusBadge } from '../../../shared/components/StatusBadge.jsx'
import { ClasesJustoAhora } from './ClasesJustoAhora.jsx'

const column = createColumnHelper()
const attendanceColumns = [
  column.accessor('numControl', { header: 'No. de control' }),
  column.accessor('codigoClase', { header: 'Clase' }),
  column.accessor('horaLlegada', {
    header: 'Hora',
    cell: (info) => info.getValue()
      ? new Intl.DateTimeFormat('es-MX', {
        timeZone: 'America/Hermosillo',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      }).format(new Date(info.getValue()))
      : 'Sin hora de llegada',
  }),
  column.accessor('estadoAsistencia', { header: 'Estado', cell: (info) => <StatusBadge status={info.getValue()} /> }),
  column.accessor('motivoJustificacion', {
    header: 'Motivo',
    cell: (info) => info.getValue() || '—',
  }),
]

function hermosilloDate() {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Hermosillo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date())
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]))
  return `${values.year}-${values.month}-${values.day}`
}

function hermosilloDateLabel() {
  return new Intl.DateTimeFormat('es-MX', {
    timeZone: 'America/Hermosillo',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(new Date()).toLocaleUpperCase('es-MX')
}

export function PrincipalView({ role = 'admin', teacherName = '' }) {
  const [classes, setClasses] = useState([])
  const [classesLoading, setClassesLoading] = useState(true)
  const [classesError, setClassesError] = useState('')
  const [attendance, setAttendance] = useState([])
  const [attendanceError, setAttendanceError] = useState('')
  const [attendanceLoading, setAttendanceLoading] = useState(true)
  const [nameFilter, setNameFilter] = useState('')
  const [stateFilter, setStateFilter] = useState('')
  const [moreFilters, setMoreFilters] = useState(false)
  const [groupFilter, setGroupFilter] = useState('')

  useEffect(() => {
    let active = true
    api.getClasses()
      .then((items) => {
        if (active) {
          setClasses(items)
          setClassesError('')
        }
      })
      .catch((error) => {
        if (active) setClassesError(error.message)
      })
      .finally(() => {
        if (active) setClassesLoading(false)
      })
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (classesLoading) return undefined

    let cancelled = false
    let timer
    async function refreshAttendance() {
      try {
        const date = hermosilloDate()
        const records = role === 'docente'
          ? (await Promise.all(classes.map((classItem) => api.getAttendanceForClass(classItem.clave, date)))).flat()
          : await api.getAttendanceForDate(date)
        if (!cancelled) {
          records.sort((left, right) => new Date(right.horaLlegada ?? 0) - new Date(left.horaLlegada ?? 0))
          setAttendance(records)
          setAttendanceError('')
        }
      } catch (error) {
        if (!cancelled) setAttendanceError(error.message)
      } finally {
        if (!cancelled) {
          setAttendanceLoading(false)
          timer = window.setTimeout(refreshAttendance, 5000)
        }
      }
    }

    refreshAttendance()
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [classes, classesLoading, role])

  const filteredAttendance = attendance.filter((record) =>
    String(record.numControl).includes(nameFilter)
    && (!stateFilter || record.estadoAsistencia === stateFilter)
    && (!groupFilter || record.codigoClase === groupFilter)
  )

  const metrics = useMemo(() => {
    const countStatus = (status) => attendance.filter((record) => record.estadoAsistencia === status).length
    return [
      { title: 'Presentes', value: countStatus('Presente'), note: 'Registros de hoy', status: 'good', icon: '✓' },
      { title: 'Retardos', value: countStatus('Retardo'), note: 'Registros de hoy', status: 'warning', icon: '◷' },
      { title: 'Faltas', value: countStatus('Falta'), note: 'Registros de hoy', status: 'bad', icon: '×' },
      { title: 'Justificados', value: countStatus('Justificada'), note: 'Registros de hoy', status: 'justified', icon: '↗' },
    ]
  }, [attendance])

  const dataError = classesError || attendanceError

  return (
    <div className="view-stack">
      <section className="welcome-banner">
        <div>
          <span className="banner-eyebrow">{hermosilloDateLabel()}</span>
          <h1>Panel principal</h1>
          <p>{role === 'docente' ? 'Resumen de asistencia de tus clases, actualizado desde la API.' : 'Resumen de asistencia y actividad registrada por la API.'}</p>
        </div>
        <div className="connected-chip"><span className="status-dot dot-good" /><span><strong>Asistencia desde API</strong><small>Registros de hoy · actualización cada 5 s</small></span></div>
      </section>
      {dataError && <p className="api-error" role="alert">{dataError}</p>}
      <section className="metrics-grid">
        {metrics.map((metric) => <MetricClayCard key={metric.title} {...metric} />)}
      </section>
      <section className="dashboard-lower">
        <ClasesJustoAhora
          classes={classes}
          attendance={attendance}
          teacherName={role === 'docente' ? teacherName : ''}
        />
        <ClayCard className="attendance-card">
          <div className="section-heading table-heading">
            <div><h2>Últimos accesos</h2><p>Asistencias de hoy guardadas por la API · actualización cada 5 s</p></div>
            <span className="count-chip">MQTT → API</span>
          </div>
          <div className="filter-toolbar">
            <span className="filter-label">Filtrar por</span>
            <input aria-label="Filtrar por número de control" placeholder="No. de control" value={nameFilter} onChange={(event) => setNameFilter(event.target.value)} />
            <select aria-label="Filtrar por estado" value={stateFilter} onChange={(event) => setStateFilter(event.target.value)}><option value="">Estado</option><option>Presente</option><option>Retardo</option><option>Falta</option><option>Justificada</option></select>
            <button type="button" className="button-quiet" onClick={() => setMoreFilters((current) => !current)}>Más filtros</button>
            {moreFilters && (
              <select aria-label="Filtrar por clase" value={groupFilter} onChange={(event) => setGroupFilter(event.target.value)}>
                <option value="">Todas las clases</option>
                {classes.map((classItem) => <option key={classItem.clave} value={classItem.clave}>{classItem.clave}</option>)}
              </select>
            )}
          </div>
          {attendanceLoading
            ? <p role="status">Consultando registros de asistencia…</p>
            : <TanStackTable data={filteredAttendance} columns={attendanceColumns} emptyMessage="La API aún no registra accesos para hoy." />}
          <div className="table-foot"><span>Mostrando {filteredAttendance.length} de {attendance.length} registros de hoy</span><span className="pagination-static">Hermosillo</span></div>
        </ClayCard>
      </section>
      {classesLoading && <p className="sr-only" role="status">Consultando tus clases…</p>}
    </div>
  )
}
