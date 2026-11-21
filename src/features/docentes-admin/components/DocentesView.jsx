import { useState } from 'react'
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
  const [selectedId, setSelectedId] = useState(teachers[0].id)
  const [search, setSearch] = useState('')
  const [groupFilter, setGroupFilter] = useState('')
  const selected = teachers.find((teacher) => teacher.id === selectedId) ?? teachers[0]
  const filteredStudents = students.filter((student) =>
    `${student.nombre} ${student.apellido} ${student.control}`.toLowerCase().includes(search.toLowerCase())
    && (!groupFilter || student.grupo === groupFilter)
  )
  function exportList() {
    const csv = ['No. de control,Alumno,Grupo,Asistencias,Estado', ...filteredStudents.map((student) =>
      `${student.control},${student.nombre} ${student.apellido},${student.grupo},${student.asistencias},${student.estado}`
    )].join('\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = `docente-${selected.id}.csv`
    link.click()
    URL.revokeObjectURL(url)
  }
  return (
    <div className="view-stack">
      <div className="page-heading"><div><span className="section-eyebrow">ADMINISTRACIÓN ESCOLAR</span><h1>Directorio de docentes</h1><p>Consulta de plantilla, grupos asignados y actividad académica.</p></div><span className="count-chip">3 docentes</span></div>
      <div className="entity-grid teacher-grid">
        {teachers.map((teacher, index) => <EntityClayCard key={teacher.id} title={teacher.nombre} subtitle={teacher.area} selected={selectedId === teacher.id} onSelect={() => setSelectedId(teacher.id)} metaItems={[[`${teacher.grupos.length} grupos`, index === 1 ? '2 aulas' : '3 aulas'], ['Asistencia docente', teacher.asistencia]]} statusBadge={{ status: teacher.asistencia }} />)}
      </div>
      <ClayCard className="teacher-detail">
        <div className="teacher-profile-detail"><span className="avatar avatar-large">{selected.iniciales}</span><div><span className="section-eyebrow">DOCENTE SELECCIONADO</span><h2>{selected.nombre}</h2><p>{selected.correo} <span>·</span> {selected.area}</p></div><StatusBadge status={selected.asistencia} /></div>
        <div className="assigned-groups"><span className="section-eyebrow">GRUPOS ASIGNADOS</span><div>{selected.grupos.map((group) => <span className="group-pill" key={group}>{group}</span>)}</div></div>
        <div className="section-heading roster-title"><div><h3>Alumnos en sus clases</h3><p>Directorio académico de muestra</p></div><button type="button" className="button-outline" onClick={exportList}>Exportar lista</button></div>
        <div className="filter-toolbar compact-filters"><span className="filter-label">Buscar</span><input aria-label="Buscar alumno" placeholder="Nombre o número de control" value={search} onChange={(event) => setSearch(event.target.value)} /><select aria-label="Filtrar por grupo" value={groupFilter} onChange={(event) => setGroupFilter(event.target.value)}><option value="">Todos los grupos</option><option value="3°B">3°B</option><option value="2°A">2°A</option></select></div>
        <TanStackTable data={filteredStudents} columns={studentColumns} />
      </ClayCard>
    </div>
  )
}