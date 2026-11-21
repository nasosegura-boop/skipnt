import { useState } from 'react'
import { createColumnHelper } from '@tanstack/react-table'
import { classrooms } from '../../../shared/data/mockData.js'
import { ClayCard, EntityClayCard } from '../../../shared/components/ClayCards.jsx'
import { StatusBadge } from '../../../shared/components/StatusBadge.jsx'
import { TanStackTable } from '../../../shared/components/TanStackTable.jsx'
import { Modal } from '../../../shared/components/Modal.jsx'

const column = createColumnHelper()
const entryColumns = [
  column.accessor('alumno', { header: 'Alumno' }),
  column.accessor('control', { header: 'No. de control' }),
  column.accessor('hora', { header: 'Hora de entrada' }),
  column.accessor('estado', { header: 'Estado', cell: (info) => <StatusBadge status={info.getValue()} /> }),
]

export function SalonesView({ mode = 'admin' }) {
  const [selectedId, setSelectedId] = useState(classrooms[0].id)
  const [rooms, setRooms] = useState(classrooms)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [addOpen, setAddOpen] = useState(false)
  const [attendanceOpen, setAttendanceOpen] = useState(false)
  const [roomName, setRoomName] = useState('')
  const [nodeId, setNodeId] = useState('')
  const [capacity, setCapacity] = useState('')
  const selectedRoom = rooms.find((item) => item.id === selectedId) ?? rooms[0]
  const roomEntries = selectedRoom.entradas.filter((entry) => {
    const matchesSearch = `${entry.alumno} ${entry.control}`.toLowerCase().includes(search.toLowerCase())
    return matchesSearch && (!statusFilter || entry.estado === statusFilter)
  })

  function addRoom(event) {
    event.preventDefault()
    if (!roomName.trim() || !nodeId.trim() || !capacity) return
    const newRoom = {
      id: `ROOM-${rooms.length + 1}`,
      nombre: roomName.trim(),
      clase: 'Sin clase asignada',
      docente: 'Sin asignar',
      ultima: 'Sin actividad registrada',
      nod: nodeId.trim(),
      entradas: [],
    }
    setRooms((current) => [...current, newRoom])
    setSelectedId(newRoom.id)
    setRoomName('')
    setNodeId('')
    setCapacity('')
    setAddOpen(false)
  }

  return (
    <div className="view-stack">
      <div className="page-heading"><div><span className="section-eyebrow">MONITOREO IOT</span><h1>Salones y accesos</h1><p>Estado de aulas y bitácora de lectores biométricos.</p></div>{mode === 'admin' && <button type="button" className="button-primary" onClick={() => setAddOpen(true)}>＋ Añadir aula</button>}</div>
      <div className="entity-grid room-grid">
        {rooms.map((item) => <EntityClayCard key={item.id} title={item.nombre} subtitle={item.nod} selected={selectedId === item.id} onSelect={() => {
          setSelectedId(item.id)
          if (mode === 'teacher') setAttendanceOpen(true)
        }} metaItems={[[item.clase, item.docente], ['Último acceso', item.ultima]]} statusBadge={{ status: 'En línea' }} />)}
      </div>
      <ClayCard className="room-log-card">
        <div className="section-heading"><div><span className="section-eyebrow">BITÁCORA BIOMÉTRICA</span><h2>{mode === 'teacher' ? 'Entradas' : 'Entradas'} · {selectedRoom.nombre === 'Aula A-3' ? 'Aula A-3' : selectedRoom.nombre}</h2><p>Actividad registrada por el lector {selectedRoom.nod}</p></div><span className="connected-chip connected-chip-light"><span className="status-dot dot-good" /><span><strong>Conectado</strong></span></span></div>
        <div className="filter-toolbar compact-filters"><span className="filter-label">Filtrar</span><input aria-label="Buscar entrada" placeholder="Nombre o número de control" value={search} onChange={(event) => setSearch(event.target.value)} /><select aria-label="Filtrar estado" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option value="">Todos los estados</option><option>Asistencia</option><option>Retardo</option><option>Justificado</option></select><span className="table-count">{roomEntries.length} eventos</span></div>
        <TanStackTable data={roomEntries} columns={entryColumns} />
      </ClayCard>
      <Modal open={addOpen} onClose={() => setAddOpen(false)} eyebrow="ALTA ADMINISTRATIVA" title="Añadir aula"
        footer={<><button type="button" className="button-outline" onClick={() => setAddOpen(false)}>Cancelar</button><button type="submit" form="add-room-form" className="button-primary">Guardar aula</button></>}>
        <form id="add-room-form" className="modal-form" onSubmit={addRoom}>
          <label>Nombre del aula<input required value={roomName} onChange={(event) => setRoomName(event.target.value)} placeholder="Ej. Aula C-2" /></label>
          <label>ID del ESP32<input required value={nodeId} onChange={(event) => setNodeId(event.target.value)} placeholder="Ej. ESP32-C2" /></label>
          <label>Capacidad<input required type="number" min="1" value={capacity} onChange={(event) => setCapacity(event.target.value)} placeholder="Ej. 32" /></label>
        </form>
      </Modal>
      <Modal open={attendanceOpen} onClose={() => setAttendanceOpen(false)} eyebrow="ASISTENCIA DEL SALÓN" title={`Quiénes asistieron · ${selectedRoom.nombre}`}
        footer={<button type="button" className="button-primary" onClick={() => setAttendanceOpen(false)}>Cerrar</button>}>
        <TanStackTable data={selectedRoom.entradas} columns={entryColumns} />
      </Modal>
    </div>
  )
}