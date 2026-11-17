import { useState } from 'react'
import { createColumnHelper } from '@tanstack/react-table'
import { classrooms } from '../../../shared/data/mockData.js'
import { ClayCard, EntityClayCard } from '../../../shared/components/ClayCards.jsx'
import { StatusBadge } from '../../../shared/components/StatusBadge.jsx'
import { TanStackTable } from '../../../shared/components/TanStackTable.jsx'

const column = createColumnHelper()
const entryColumns = [
  column.accessor('alumno', { header: 'Alumno' }),
  column.accessor('control', { header: 'No. de control' }),
  column.accessor('hora', { header: 'Hora de entrada' }),
  column.accessor('estado', { header: 'Estado', cell: (info) => <StatusBadge status={info.getValue()} /> }),
]

export function SalonesView() {
  const [selectedId, setSelectedId] = useState(classrooms[0].id)
  const room = classrooms.find((item) => item.id === selectedId) ?? classrooms[0]
  return (
    <div className="view-stack">
      <div className="page-heading"><div><span className="section-eyebrow">MONITOREO IOT</span><h1>Salones y accesos</h1><p>Estado de aulas y bitácora de lectores biométricos.</p></div><button type="button" className="button-primary" disabled>＋ Añadir aula</button></div>
      <div className="entity-grid room-grid">
        {classrooms.map((item) => <EntityClayCard key={item.id} title={item.nombre} subtitle={item.nod} selected={selectedId === item.id} onSelect={() => setSelectedId(item.id)} metaItems={[[item.clase, item.docente], ['Último acceso', item.ultima]]} statusBadge={{ status: 'En línea' }} />)}
      </div>
      <ClayCard className="room-log-card">
        <div className="section-heading"><div><span className="section-eyebrow">BITÁCORA BIOMÉTRICA</span><h2>Entradas · {room.nombre}</h2><p>Actividad registrada por el lector {room.nod}</p></div><span className="connected-chip connected-chip-light"><span className="status-dot dot-good" /><span><strong>Conectado</strong></span></span></div>
        <div className="filter-toolbar compact-filters"><span className="filter-label">Filtrar</span><input aria-label="Buscar entrada" placeholder="Nombre o número de control" disabled /><select aria-label="Filtrar estado" disabled defaultValue=""><option value="">Todos los estados</option></select><span className="table-count">{room.entradas.length} eventos</span></div>
        <TanStackTable data={room.entradas} columns={entryColumns} />
      </ClayCard>
    </div>
  )
}