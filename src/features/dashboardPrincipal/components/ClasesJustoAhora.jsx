import { ClayCard } from '../../../shared/components/ClayCards.jsx'
import { StatusBadge } from '../../../shared/components/StatusBadge.jsx'

const weekDays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const weekdayLabels = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado']

function getHermosilloTime() {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Hermosillo',
    weekday: 'long',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date())
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]))
  return {
    day: weekDays.indexOf(values.weekday),
    minutes: Number(values.hour) * 60 + Number(values.minute),
  }
}

function toMinutes(value) {
  const [hours, minutes] = (value ?? '').split(':').map(Number)
  return hours * 60 + minutes
}

function formatTime(value) {
  return value?.slice(0, 5) ?? '--:--'
}

function formatArrival(value) {
  return new Intl.DateTimeFormat('es-MX', {
    timeZone: 'America/Hermosillo',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value))
}

function scheduleInfo(classItem, now) {
  const day = weekDays.indexOf(classItem.diaSemana)
  if (day < 0) return null

  const start = toMinutes(classItem.horaInicio)
  const end = toMinutes(classItem.horaFinal)
  const isActive = day === now.day && now.minutes >= start && now.minutes <= end
  let minutesUntil = ((day - now.day + 7) % 7) * 1440 + start - now.minutes
  if (isActive) minutesUntil = 0
  else if (minutesUntil < 0) minutesUntil += 7 * 1440

  return { classItem, day, isActive, minutesUntil }
}

export function ClasesJustoAhora({ classes = [], attendance = [], teacherName = '' }) {
  const now = getHermosilloTime()
  const scheduledClasses = classes
    .filter((classItem) => !classItem.bloqueo)
    .map((classItem) => scheduleInfo(classItem, now))
    .filter(Boolean)
    .sort((left, right) => left.minutesUntil - right.minutesUntil)
  const selected = scheduledClasses[0]
  const next = scheduledClasses[1]
  const latestAttendance = selected
    ? attendance
      .filter((record) => record.codigoClase === selected.classItem.clave)
      .sort((left, right) => new Date(right.horaLlegada ?? 0) - new Date(left.horaLlegada ?? 0))[0]
    : null

  return (
    <ClayCard className="live-classes-card">
      <div className="section-heading">
        <div><h2>Clases justo ahora</h2><p>Horario y accesos consultados desde la API</p></div>
      </div>
      {selected ? (
        <>
          <div className="live-class">
            <div className="live-class-top">
              <span className={selected.isActive ? 'live-pulse' : 'status-dot dot-warning'} />
              {selected.isActive ? 'En curso' : 'Próxima clase'}
              <span className="live-time">{weekdayLabels[selected.day]} · {formatTime(selected.classItem.horaInicio)}–{formatTime(selected.classItem.horaFinal)}</span>
            </div>
            <h3>{selected.classItem.nombre}</h3>
            <div className="class-detail"><span>Clave</span><strong>{selected.classItem.clave}</strong></div>
            <div className="class-detail"><span>Docente</span><strong>{teacherName || `No. de control ${selected.classItem.num_Docente}`}</strong></div>
            <div className="class-detail"><span>Aula</span><strong>{selected.classItem.aula || 'Sin aula asignada'}</strong></div>
            <div className="last-entry">
              <div>
                <span>Último registro de hoy</span>
                <strong>{latestAttendance
                  ? `Control ${latestAttendance.numControl} · ${latestAttendance.horaLlegada ? formatArrival(latestAttendance.horaLlegada) : 'Sin llegada (justificada)'}`
                  : 'Sin accesos registrados'}</strong>
              </div>
              {latestAttendance && <StatusBadge status={latestAttendance.estadoAsistencia} />}
            </div>
          </div>
          <div className="class-overview">
            <span className="section-eyebrow">{selected.isActive ? 'Próxima clase' : 'Después'}</span>
            {next
              ? <><strong>{next.classItem.nombre}</strong><span>{weekdayLabels[next.day]} · {formatTime(next.classItem.horaInicio)}</span></>
              : <span>No hay otra clase programada.</span>}
          </div>
        </>
      ) : (
        <p role="status">No hay clases programadas para este docente.</p>
      )}
    </ClayCard>
  )
}
