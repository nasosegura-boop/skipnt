import { useState } from 'react'
import { createColumnHelper } from '@tanstack/react-table'
import { groups, students } from '../../../shared/data/mockData.js'
import { ClayCard, EntityClayCard } from '../../../shared/components/ClayCards.jsx'
import { StatusBadge } from '../../../shared/components/StatusBadge.jsx'
import { TanStackTable } from '../../../shared/components/TanStackTable.jsx'
import { ExcepcionesPanel } from './ExcepcionesPanel.jsx'

const column = createColumnHelper()
const rosterColumns = [
  column.accessor('control', { header: 'No. de control' }),
  column.accessor('nombre', { header: 'Alumno', cell: (info) => `${info.getValue()} ${info.row.original.apellido}` }),
  column.accessor('asistencias', { header: 'Asistencias' }),
  column.accessor('calificacion', { header: 'Promedio', cell: (info) => info.getValue().toFixed(1) }),
  column.accessor('estado', { header: 'Estado', cell: (info) => <StatusBadge status={info.getValue()} /> }),
]

export function GruposView() {
  const [selectedId, setSelectedId] = useState(groups[0].id)
  const group = groups.find((item) => item.id === selectedId) ?? groups[0]
  const roster = students.filter((student) => student.grupo === group.grado)
  return (
    <div className="view-stack">
      <div className="page-heading"><div><span className="section-eyebrow">ORGANIZACIÓN ACADÉMICA</span><h1>Mis grupos</h1><p>Consulta grupos asignados, reglas de acceso y asistencia.</p></div><span className="count-chip">3 grupos asignados</span></div>
      <div className="entity-grid group-grid">
        {groups.map((item) => <EntityClayCard key={item.id} title={`${item.grado} · ${item.materia}`} subtitle={`${item.aula} · ${item.horario}`} selected={selectedId === item.id} onSelect={() => setSelectedId(item.id)} metaItems={[[`${item.alumnos} alumnos`, `${item.asistencia}% asistencia`]]} statusBadge={{ status: item.puerta }} />)}
      </div>
      <ClayCard className="group-detail-card">
        <div className="detail-title">
          <div><span className="section-eyebrow">DETALLE DEL GRUPO</span><h2>{group.grado} · {group.materia}</h2><p>{group.aula} <span>·</span> {group.horario}</p></div>
          <button type="button" className="button-outline" disabled>Exportar lista</button>
        </div>
        <div className="settings-grid">
          <div className="setting-card"><span>Hora de entrada</span><strong>{group.horaEntrada}</strong><small>Horario programado</small></div>
          <div className="setting-card"><span>Asistencias mínimas</span><strong>{group.minAsistencias} <small>de 30</small></strong><small>Derecho a examen</small></div>
          <div className="setting-card"><span>Puerta ESP32</span><strong><StatusBadge status={group.puerta} /></strong><small>Regla asignada al horario</small></div>
        </div>
        <ExcepcionesPanel />
        <div className="section-heading roster-title"><div><h3>Alumnos del grupo</h3><p>Registro académico de muestra</p></div><span className="table-count">{roster.length} alumnos</span></div>
        <div className="filter-toolbar compact-filters"><span className="filter-label">Filtros</span><input aria-label="Filtrar alumno por nombre" placeholder="Nombre o apellido" disabled /><input aria-label="Filtrar alumno por control" placeholder="No. de control" disabled /><select aria-label="Filtrar derecho a examen" disabled defaultValue=""><option value="">Derecho a examen</option></select></div>
        <TanStackTable data={roster} columns={rosterColumns} />
      </ClayCard>
    </div>
  )
}