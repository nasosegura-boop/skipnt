import { useEffect, useState } from 'react'
import { createColumnHelper } from '@tanstack/react-table'
import { api } from '../../../shared/services/apiClient.js'
import { ClayCard, EntityClayCard } from '../../../shared/components/ClayCards.jsx'
import { StatusBadge } from '../../../shared/components/StatusBadge.jsx'
import { TanStackTable } from '../../../shared/components/TanStackTable.jsx'
import { FingerPrintCaptureCard } from '../../alumnosRegistro/components/FingerPrintCaptureCard.jsx'

const column = createColumnHelper()

const studentColumns = [
  column.accessor('numControl', { header: 'No. de control' }),
  column.accessor('nombre', {
    header: 'Alumno',
    cell: (info) => [info.getValue(), info.row.original.apellidoP, info.row.original.apellidoM].filter(Boolean).join(' '),
  }),
  column.accessor('classAssignments', {
    header: 'Clases del docente',
    cell: (info) => info.getValue().length
      ? info.getValue().map((classItem) => `${classItem.clave} · ${classItem.nombre}`).join(', ')
      : 'Sin inscripción en sus clases',
  }),
]

function personName(person) {
  return [person.nombre, person.apellidoP, person.apellidoM].filter(Boolean).join(' ')
}

function initials(person) {
  return [person.nombre, person.apellidoP]
    .filter(Boolean)
    .map((part) => part[0])
    .join('')
    .toUpperCase() || 'D'
}

function isTeacher(person) {
  return person.rolPersona === 'Maestro'
}

function isStudent(person) {
  return person.rolPersona === 'Estudiante'
}

export function DocentesView() {
  const [teachers, setTeachers] = useState([])
  const [registeredStudents, setRegisteredStudents] = useState([])
  const [classes, setClasses] = useState([])
  const [selectedControl, setSelectedControl] = useState('')
  const [roster, setRoster] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [rosterLoading, setRosterLoading] = useState(false)
  const [rosterError, setRosterError] = useState('')
  const [search, setSearch] = useState('')
  const [classFilter, setClassFilter] = useState('')

  useEffect(() => {
    let active = true
    setLoading(true)
    setLoadError('')
    Promise.all([api.getPersons(), api.getClasses()])
      .then(([people, nextClasses]) => {
        if (!active) return
        const registeredTeachers = people
          .filter(isTeacher)
          .sort((left, right) => personName(left).localeCompare(personName(right)))
        setRegisteredStudents(people.filter(isStudent))
        setTeachers(registeredTeachers)
        setClasses(nextClasses)
        setSelectedControl((current) => registeredTeachers.some((teacher) => String(teacher.numControl) === current)
          ? current
          : String(registeredTeachers[0]?.numControl ?? ''))
      })
      .catch((error) => {
        if (active) setLoadError(error.message)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [])

  const selected = teachers.find((teacher) => String(teacher.numControl) === selectedControl)
  const assignedClasses = selected
    ? classes.filter((classItem) => Number(classItem.num_Docente) === Number(selected.numControl))
    : []

  useEffect(() => {
    let active = true
    setRoster([])
    setRosterError('')
    setClassFilter('')

    const classesForTeacher = selected
      ? classes.filter((classItem) => Number(classItem.num_Docente) === Number(selected.numControl))
      : []
    if (!selected) {
      setRosterLoading(false)
      return () => { active = false }
    }
    if (classesForTeacher.length === 0) {
      setRoster(registeredStudents.map((student) => ({ ...student, classAssignments: [] })))
      setRosterLoading(false)
      return () => { active = false }
    }

    setRosterLoading(true)
    Promise.all(classesForTeacher.map(async (classItem) => {
      const students = await api.getClassStudents(classItem.clave)
      return students.map((student) => ({
        numControl: student.numControl,
        classAssignment: { clave: classItem.clave, nombre: classItem.nombre },
      }))
    }))
      .then((enrollmentsByClass) => {
        if (!active) return
        const assignmentsByControl = new Map()
        for (const enrollment of enrollmentsByClass.flat()) {
          const control = String(enrollment.numControl)
          const assignments = assignmentsByControl.get(control) ?? []
          assignments.push(enrollment.classAssignment)
          assignmentsByControl.set(control, assignments)
        }
        setRoster(registeredStudents.map((student) => ({
          ...student,
          classAssignments: assignmentsByControl.get(String(student.numControl)) ?? [],
        })))
      })
      .catch((error) => {
        if (active) setRosterError(error.message)
      })
      .finally(() => {
        if (active) setRosterLoading(false)
      })

    return () => { active = false }
  }, [selected, classes, registeredStudents])

  const filteredStudents = roster.filter((student) => {
    const assignedClassesText = student.classAssignments.map((classItem) => `${classItem.clave} ${classItem.nombre}`).join(' ')
    const searchable = `${personName(student)} ${student.numControl} ${assignedClassesText}`.toLowerCase()
    const matchesClass = !classFilter
      || (classFilter === 'unassigned'
        ? student.classAssignments.length === 0
        : student.classAssignments.some((classItem) => classItem.clave === classFilter))
    return searchable.includes(search.toLowerCase()) && matchesClass
  })

  function exportList() {
    const escapeCsv = (value) => `"${String(value ?? '').replace(/"/g, '""')}"`
    const csv = [
      ['No. de control', 'Alumno', 'Clases del docente'].map(escapeCsv).join(','),
      ...filteredStudents.map((student) => [
        student.numControl,
        personName(student),
        student.classAssignments.map((classItem) => `${classItem.clave} · ${classItem.nombre}`).join('; ') || 'Sin inscripción en sus clases',
      ].map(escapeCsv).join(',')),
    ].join('\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = `docente-${selected?.numControl ?? 'directorio'}.csv`
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 0)
  }

  return (
    <div className="view-stack">
      <div className="page-heading">
        <div><span className="section-eyebrow">ADMINISTRACIÓN ESCOLAR</span><h1>Directorio de docentes</h1><p>Docentes registrados, clases asignadas y alumnos inscritos.</p></div>
        <span className="count-chip">{loading ? 'Consultando…' : `${teachers.length} docentes`}</span>
      </div>
      {loading && <p role="status">Consultando docentes registrados…</p>}
      {loadError && <p className="api-error" role="alert">{loadError}</p>}
      {!loading && !loadError && teachers.length === 0 && <p role="status">No hay personas con rol Maestro registradas.</p>}
      <div className="entity-grid teacher-grid">
        {teachers.map((teacher) => {
          const teacherClasses = classes.filter((classItem) => Number(classItem.num_Docente) === Number(teacher.numControl))
          return (
            <EntityClayCard
              key={teacher.numControl}
              title={personName(teacher)}
              subtitle={`No. de control ${teacher.numControl}`}
              selected={selectedControl === String(teacher.numControl)}
              onSelect={() => {
                setSelectedControl(String(teacher.numControl))
                setSearch('')
              }}
              metaItems={[
                ['Clases asignadas', teacherClasses.length],
                ['Materias', teacherClasses.map((classItem) => classItem.nombre).filter(Boolean).join(', ') || 'Sin asignar'],
              ]}
              statusBadge={{ status: 'Registrado', label: 'Docente registrado' }}
            />
          )
        })}
      </div>
      {selected && (
        <>
          <FingerPrintCaptureCard
            key={selected.numControl}
            numControl={selected.numControl}
            title={`Registrar huella de ${personName(selected)}`}
          />
          <ClayCard className="teacher-detail">
            <div className="teacher-profile-detail">
              <span className="avatar avatar-large">{initials(selected)}</span>
              <div><span className="section-eyebrow">DOCENTE SELECCIONADO</span><h2>{personName(selected)}</h2><p>No. de control: {selected.numControl}</p></div>
              <StatusBadge status="Registrado" label="Docente registrado" />
            </div>
            <div className="assigned-groups">
              <span className="section-eyebrow">CLASES ASIGNADAS</span>
              <div>
                {assignedClasses.length
                  ? assignedClasses.map((classItem) => <span className="group-pill" key={classItem.clave}>{classItem.clave} · {classItem.nombre}</span>)
                  : <p>Este docente todavía no tiene clases asignadas.</p>}
              </div>
            </div>
            <div className="section-heading roster-title">
              <div><h3>Todos los alumnos registrados</h3><p>Se muestran todos los alumnos de la API; las clases indican si están inscritos con este docente.</p></div>
              <button type="button" className="button-outline" onClick={exportList} disabled={!filteredStudents.length}>Exportar lista</button>
            </div>
            <div className="filter-toolbar compact-filters">
              <span className="filter-label">Buscar</span>
              <input aria-label="Buscar alumno" placeholder="Nombre, control o clase" value={search} onChange={(event) => setSearch(event.target.value)} />
              <select aria-label="Filtrar alumnos por clase" value={classFilter} onChange={(event) => setClassFilter(event.target.value)}>
                <option value="">Todos los alumnos</option>
                <option value="unassigned">Sin inscripción con este docente</option>
                {assignedClasses.map((classItem) => <option key={classItem.clave} value={classItem.clave}>{classItem.clave} · {classItem.nombre}</option>)}
              </select>
            </div>
            {rosterLoading && <p role="status">Consultando las inscripciones del docente…</p>}
            {rosterError && <p className="api-error" role="alert">{rosterError}</p>}
            {!rosterLoading && !rosterError && (
              <TanStackTable
                data={filteredStudents}
                columns={studentColumns}
                emptyMessage={roster.length ? 'No hay alumnos que coincidan con los filtros.' : 'No hay alumnos registrados para mostrar.'}
              />
            )}
          </ClayCard>
        </>
      )}
    </div>
  )
}