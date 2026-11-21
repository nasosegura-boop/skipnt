import { useState } from 'react'
import { createColumnHelper } from '@tanstack/react-table'
import { groups, students } from '../../../shared/data/mockData.js'
import { ClayCard, EntityClayCard } from '../../../shared/components/ClayCards.jsx'
import { StatusBadge } from '../../../shared/components/StatusBadge.jsx'
import { TanStackTable } from '../../../shared/components/TanStackTable.jsx'
import { Modal } from '../../../shared/components/Modal.jsx'
import { ExcepcionesPanel } from './ExcepcionesPanel.jsx'

const column = createColumnHelper()
const attendanceDays = [
  { label: 'Lun', date: '17 nov', today: false },
  { label: 'Mar', date: '18 nov', today: false },
  { label: 'Mié', date: '19 nov', today: false },
  { label: 'Jue', date: '20 nov', today: false },
  { label: 'Vie', date: '21 nov', today: true },
  { label: 'Lun', date: '24 nov', today: false },
  { label: 'Mar', date: '25 nov', today: false },
  { label: 'Mié', date: '26 nov', today: false },
  { label: 'Jue', date: '27 nov', today: false },
  { label: 'Vie', date: '28 nov', today: false },
]

function getDayStatus(student, dayIndex) {
  if (attendanceDays[dayIndex].today) return student.hoy
  const pattern = (student.id + dayIndex * 3) % 10
  if (pattern === 0) return 'Falta'
  if (pattern === 3) return 'Retardo'
  if (pattern === 7) return 'Justificado'
  return 'Asistencia'
}

export function GruposView({ role = 'docente' }) {
  const [groupList, setGroupList] = useState(groups)
  const [selectedId, setSelectedId] = useState(groups[0].id)
  const [selectedDayIndex, setSelectedDayIndex] = useState(4)
  const [attendanceOpen, setAttendanceOpen] = useState(false)
  const [editOpen, setEditOpen] = useState(false)
  const group = groupList.find((item) => item.id === selectedId) ?? groupList[0]
  const roster = students.filter((student) => student.grupo === group.grado)
  const dailyRoster = roster.map((student) => ({ ...student, estadoDiario: getDayStatus(student, selectedDayIndex), faltasDia: getDayStatus(student, selectedDayIndex) === 'Falta' ? 1 : 0 }))
  const dailyColumns = [
    column.accessor('control', { header: 'No. de control' }),
    column.accessor('nombre', { header: 'Alumno', cell: (info) => `${info.getValue()} ${info.row.original.apellido}` }),
    column.accessor('estadoDiario', { header: 'Estado', cell: (info) => <StatusBadge status={info.getValue()} /> }),
    column.accessor('faltasDia', { header: 'Faltas' }),
  ]

  function saveGroupSettings(event) {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    setGroupList((current) => current.map((item) => item.id === group.id ? {
      ...item,
      horaEntrada: formData.get('horaEntrada'),
      minAsistencias: Number(formData.get('minAsistencias')),
      puerta: formData.get('puerta'),
    } : item))
    setEditOpen(false)
  }

  return (
    <div className="view-stack">
      <div className="page-heading"><div><span className="section-eyebrow">ORGANIZACIÓN ACADÉMICA</span><h1>Mis grupos</h1><p>Consulta grupos asignados, reglas de acceso y asistencia.</p></div><span className="count-chip">3 grupos asignados</span></div>
      <div className="entity-grid group-grid">
        {groupList.map((item) => <EntityClayCard key={item.id} title={`${item.grado} · ${item.materia}`} subtitle={`${item.aula} · ${item.horario}`} selected={selectedId === item.id} onSelect={() => {
          setSelectedId(item.id)
        }} actionLabel={role === 'docente' ? 'Ver Lista' : undefined} onAction={() => {
          setSelectedId(item.id)
          setSelectedDayIndex(4)
          setAttendanceOpen(true)
        }} metaItems={[[`${item.alumnos} alumnos`, `${item.asistencia}% asistencia`]]} statusBadge={{ status: item.puerta }} />)}
      </div>
      <ClayCard className="group-detail-card">
        <div className="detail-title">
          <div><span className="section-eyebrow">DETALLE DEL GRUPO</span><h2>{group.grado} · {group.materia}</h2><p>{group.aula} <span>·</span> {group.horario}</p></div>
          <button type="button" className="button-outline" onClick={() => setEditOpen(true)}>Editar configuración</button>
        </div>
        <div className="settings-grid">
          <div className="setting-card"><span>Hora de entrada</span><strong>{group.horaEntrada}</strong><small>Horario programado</small></div>
          <div className="setting-card"><span>Asistencias mínimas</span><strong>{group.minAsistencias} <small>de 30</small></strong><small>Derecho a examen</small></div>
          <div className="setting-card"><span>Puerta ESP32</span><strong><StatusBadge status={group.puerta} /></strong><small>Regla asignada al horario</small></div>
        </div>
        <ExcepcionesPanel />
      </ClayCard>
      <Modal open={attendanceOpen && role === 'docente'} onClose={() => setAttendanceOpen(false)}
        eyebrow="ASISTENCIA DEL GRUPO" title={`Lista de asistencia · ${group.grado} · ${attendanceDays[selectedDayIndex].date}`}
        footer={<button type="button" className="button-primary" onClick={() => setAttendanceOpen(false)}>Cerrar</button>}>
        <div className="attendance-modal-content">
          <div className="attendance-day-scroll" role="tablist" aria-label="Días de asistencia">
            {attendanceDays.map((day, index) => <button
              type="button"
              role="tab"
              aria-selected={selectedDayIndex === index}
              className={`attendance-day${selectedDayIndex === index ? ' attendance-day-selected' : ''}`}
              key={`${day.date}-${day.label}`}
              onClick={() => setSelectedDayIndex(index)}
            ><strong>{day.label}</strong><span>{day.date}</span>{day.today && <small>Hoy</small>}</button>)}
          </div>
          <TanStackTable data={dailyRoster} columns={dailyColumns} emptyMessage="No hay alumnos registrados en este grupo." />
        </div>
      </Modal>
      <Modal open={editOpen} onClose={() => setEditOpen(false)} eyebrow="CONFIGURACIÓN DEL GRUPO" title={`Editar · ${group.grado}`}
        footer={<><button type="button" className="button-outline" onClick={() => setEditOpen(false)}>Cancelar</button><button type="submit" form="group-settings-form" className="button-primary">Guardar cambios</button></>}>
        <form id="group-settings-form" className="modal-form" onSubmit={saveGroupSettings}>
          <label>Hora de llegada<input required type="time" name="horaEntrada" defaultValue={group.horaEntrada} /></label>
          <label>Asistencias mínimas<input required type="number" name="minAsistencias" min="0" max="30" defaultValue={group.minAsistencias} /></label>
          <label>Acceso de puerta<select required name="puerta" defaultValue={group.puerta}><option value="Bloqueo activo">Bloqueo activo</option><option value="Acceso libre">Paso libre</option></select></label>
        </form>
      </Modal>
    </div>
  )
}