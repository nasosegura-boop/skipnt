import { createColumnHelper } from '@tanstack/react-table'
import { students, teachers } from '../../../shared/data/mockData.js'
import { ClayCard, EntityClayCard } from '../../../shared/components/ClayCards.jsx'
import { StatusBadge } from '../../../shared/components/StatusBadge.jsx'
import { TanStackTable } from '../../../shared/components/TanStackTable.jsx'

const column = createColumnHelper()
const studentColumns = [
  column.accessor('control', { header: 'No. de control' }),
  column.accessor('nombre', { header: 'Alumno', cell: (info) => `${info.getValue()} ${info.row.original.apellido}` }),
  column.accessor('grupo', { header: 'Grupo' }),
  column.accessor('asistencias', { header: 'Asistencias' }),
  column.accessor('estado', { header: 'Estado', cell: (info) => <StatusBadge status={info.getValue()} /> }),
]

export function DocentesView() {
  const selected = teachers[0]
  return (
    <div className="view-stack">
      <div className="page-heading"><div><span className="section-eyebrow">ADMINISTRACIÓN ESCOLAR</span><h1>Directorio de docentes</h1><p>Consulta de plantilla, grupos asignados y actividad académica.</p></div><span className="count-chip">3 docentes</span></div>
      <div className="entity-grid teacher-grid">
        {teachers.map((teacher, index) => <EntityClayCard key={teacher.id} title={teacher.nombre} subtitle={teacher.area} metaItems={[[`${teacher.grupos.length} grupos`, index === 1 ? '2 aulas' : '3 aulas'], ['Asistencia docente', teacher.asistencia]]} statusBadge={{ status: teacher.asistencia }} />)}
      </div>
      <ClayCard className="teacher-detail">
        <div className="teacher-profile-detail"><span className="avatar avatar-large">{selected.iniciales}</span><div><span className="section-eyebrow">DOCENTE SELECCIONADO</span><h2>{selected.nombre}</h2><p>{selected.correo} <span>·</span> {selected.area}</p></div><StatusBadge status={selected.asistencia} /></div>
        <div className="assigned-groups"><span className="section-eyebrow">GRUPOS ASIGNADOS</span><div>{selected.grupos.map((group) => <span className="group-pill" key={group}>{group}</span>)}</div></div>
        <div className="section-heading roster-title"><div><h3>Alumnos en sus clases</h3><p>Directorio académico de muestra</p></div><button type="button" className="button-outline" disabled>Exportar lista</button></div>
        <div className="filter-toolbar compact-filters"><span className="filter-label">Buscar</span><input aria-label="Buscar alumno" placeholder="Nombre o número de control" disabled /><select aria-label="Filtrar por grupo" disabled defaultValue=""><option value="">Todos los grupos</option></select></div>
        <TanStackTable data={students} columns={studentColumns} />
      </ClayCard>
    </div>
  )
}