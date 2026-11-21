import { useState } from 'react'
import { createColumnHelper } from '@tanstack/react-table'
import { students } from '../../../shared/data/mockData.js'
import { ClayCard } from '../../../shared/components/ClayCards.jsx'
import { StatusBadge } from '../../../shared/components/StatusBadge.jsx'
import { TanStackTable } from '../../../shared/components/TanStackTable.jsx'
import { FingerPrintCaptureCard } from './FingerPrintCaptureCard.jsx'
import { Modal } from '../../../shared/components/Modal.jsx'

const column = createColumnHelper()
const studentColumns = [
  column.display({ id: 'selection', header: 'Sel.', cell: () => <input type="radio" name="student" disabled aria-label="Seleccionar alumno" /> }),
  column.accessor('control', { header: 'No. de control' }),
  column.accessor('nombre', { header: 'Nombre completo', cell: (info) => `${info.getValue()} ${info.row.original.apellido}` }),
  column.accessor('grupo', { header: 'Grado y grupo' }),
  column.display({ id: 'access', header: 'Acceso puerta', cell: () => <StatusBadge status="En línea" label="Habilitado" /> }),
]

function StudentDirectory() {
  const [search, setSearch] = useState('')
  const [selectedId, setSelectedId] = useState(null)
  const [action, setAction] = useState(null)
  const [reason, setReason] = useState('')
  const [modifyDraft, setModifyDraft] = useState(null)
  const [studentList, setStudentList] = useState(students)
  const filtered = studentList.filter((student) => `${student.nombre} ${student.apellido} ${student.control} ${student.grupo}`.toLowerCase().includes(search.toLowerCase()))
  const selected = studentList.find((student) => student.id === selectedId)
  const directoryColumns = [
    column.display({ id: 'selection', header: 'Sel.', cell: ({ row }) => <input type="radio" name="student" checked={selectedId === row.original.id} onChange={() => setSelectedId(row.original.id)} aria-label={`Seleccionar ${row.original.nombre}`} /> }),
    ...studentColumns.slice(1),
  ]

  function openAction(nextAction) {
    if (nextAction === 'Modificar' && selected) {
      setModifyDraft({
        control: selected.control,
        nombre: selected.nombre,
        apellidos: selected.apellido,
        grupo: selected.grupo,
      })
    }
    setAction(nextAction)
  }

  function lookupModifyControl(control) {
    const match = studentList.find((student) => student.control === control)
    setModifyDraft(match ? {
      control: match.control,
      nombre: match.nombre,
      apellidos: match.apellido,
      grupo: match.grupo,
    } : { control, nombre: '', apellidos: '', grupo: '' })
  }

  function performAction(event) {
    event.preventDefault()
    if (!selected) return
    if (action === 'Eliminar') {
      setStudentList((current) => current.filter((student) => student.id !== selected.id))
    } else if (action === 'Modificar') {
      const data = new FormData(event.currentTarget)
      setStudentList((current) => current.map((student) => student.id === selected.id ? {
        ...student,
        control: data.get('control') || student.control,
        nombre: data.get('nombre') || student.nombre,
        apellido: data.get('apellidos') || student.apellido,
        grupo: data.get('grupo') || student.grupo,
      } : student))
    }
    setAction(null)
    setReason('')
    setSelectedId(null)
  }

  return (
    <ClayCard className="directory-card">
      <div className="section-heading"><div><span className="section-eyebrow">PADRÓN ESTUDIANTIL</span><h2>Administración de alumnos</h2><p>Consulta del registro escolar · Datos de muestra</p></div><span className="count-chip">{studentList.length} registros</span></div>
      <div className="directory-toolbar"><input aria-label="Buscar alumno" placeholder="Buscar por nombre, apellido, control o grupo..." value={search} onChange={(event) => setSearch(event.target.value)} /><div className="student-actions"><button type="button" className="button-primary" disabled={!selected} onClick={() => openAction('Modificar')}>Modificar</button><button type="button" className="button-warning" disabled={!selected} onClick={() => openAction('Restringir')}>Restringir</button><button type="button" className="button-danger" disabled={!selected} onClick={() => openAction('Eliminar')}>Eliminar</button></div></div>
      <TanStackTable data={filtered} columns={directoryColumns} />
      <Modal open={Boolean(action)} onClose={() => setAction(null)} eyebrow="OPERACIÓN ADMINISTRATIVA" title={`${action ?? ''} alumno`}
        footer={<><button type="button" className="button-outline" onClick={() => setAction(null)}>Cancelar</button><button type="submit" form="student-action-form" className={action === 'Eliminar' ? 'button-danger' : 'button-primary'}>{action === 'Modificar' ? 'Guardar cambios' : action === 'Restringir' ? 'Confirmar restricción' : 'Confirmar eliminación'}</button></>}>
        {selected && <form id="student-action-form" className="modal-form" onSubmit={performAction}>
          {action === 'Modificar' ? <>
            <label className="control-highlight">Número de control<input name="control" value={modifyDraft?.control ?? ''} onChange={(event) => lookupModifyControl(event.target.value)} /></label>
            <label>Nombre<input name="nombre" value={modifyDraft?.nombre ?? ''} onChange={(event) => setModifyDraft({ ...modifyDraft, nombre: event.target.value })} /></label>
            <label>Apellidos<input name="apellidos" value={modifyDraft?.apellidos ?? ''} onChange={(event) => setModifyDraft({ ...modifyDraft, apellidos: event.target.value })} /></label>
            <label>Grado y grupo<input name="semestre" value={modifyDraft?.grupo ?? ''} onChange={(event) => setModifyDraft({ ...modifyDraft, grupo: event.target.value })} /></label>
            <div className="fingerprint-modal-grid"><FingerPrintCaptureCard initialProgress={2} title="Huellas del alumno" /></div>
          </> : <>
            <p>{action === 'Eliminar' ? `¿Eliminar definitivamente el registro de ${selected.nombre} ${selected.apellido}?` : `Captura el motivo para restringir el acceso de ${selected.nombre} ${selected.apellido}.`}</p>
            {action === 'Restringir' && <label>Motivo<textarea required value={reason} onChange={(event) => setReason(event.target.value)} /></label>}
          </>}
        </form>}
      </Modal>
    </ClayCard>
  )
}

function StudentRegistration() {
  const [saved, setSaved] = useState(false)
  const [form, setForm] = useState({ nombre: '', apellidos: '', control: '', grupo: '' })
  const [foundStudent, setFoundStudent] = useState(false)
  function lookupControl(control) {
    const match = students.find((student) => student.control === control)
    setFoundStudent(Boolean(match))
    setSaved(false)
    setForm(match ? {
      nombre: match.nombre,
      apellidos: match.apellido,
      control: match.control,
      grupo: match.grupo,
    } : { nombre: '', apellidos: '', control, grupo: '' })
  }
  function saveStudent(event) {
    event.preventDefault()
    setSaved(true)
  }
  return (
    <div className="view-stack">
      <div className="page-heading"><div><span className="section-eyebrow">PADRÓN ESTUDIANTIL</span><h1>Registro del alumno</h1><p>Vista previa del formulario académico y módulo biométrico.</p></div><span className="count-chip">Alta de alumno</span></div>
      <div className="registration-layout">
        <ClayCard className="student-form-card">
          <div className="section-heading"><div><h2>Datos académicos</h2><p>Información general del estudiante</p></div><span className="form-step">01 <span>/ 02</span></span></div>
          <form id="student-registration-form" className="form-grid" onSubmit={saveStudent}>
            <label className="control-highlight">Número de control<input required value={form.control} onChange={(event) => lookupControl(event.target.value)} placeholder="Ej. 21430099" />{foundStudent && <small className="control-found">Alumno encontrado · Datos cargados automáticamente</small>}</label>
            <div className="student-info-label"><span>Nombre(s) del alumno</span><strong>{foundStudent ? form.nombre : '—'}</strong></div>
            <div className="student-info-label"><span>Apellidos del alumno</span><strong>{foundStudent ? form.apellidos : '—'}</strong></div>
            <div className="student-info-label"><span>Semestre</span><strong>{foundStudent ? form.grupo : '—'}</strong></div>
          </form>
          <div className="form-footer"><span>{saved ? 'Registro preparado correctamente.' : 'Completa los datos académicos y personales.'}</span><button type="submit" form="student-registration-form" className="button-primary">{saved ? 'Registro guardado' : 'Guardar registro'}</button></div>
        </ClayCard>
        <FingerPrintCaptureCard />
      </div>
    </div>
  )
}

export function AlumnosRegistroView({ mode = 'directory' }) {
  return mode === 'register' ? <StudentRegistration /> : <div className="view-stack"><div className="page-heading"><div><span className="section-eyebrow">ADMINISTRACIÓN ESCOLAR</span><h1>Alumnos</h1><p>Directorio académico y estado de acceso.</p></div></div><StudentDirectory /></div>
}