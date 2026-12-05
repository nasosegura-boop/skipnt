import { useEffect, useState } from 'react'
import { createColumnHelper } from '@tanstack/react-table'
import { api } from '../../../shared/services/apiClient.js'
import { ClayCard } from '../../../shared/components/ClayCards.jsx'
import { TanStackTable } from '../../../shared/components/TanStackTable.jsx'
import { FingerPrintCaptureCard } from './FingerPrintCaptureCard.jsx'
import { Modal } from '../../../shared/components/Modal.jsx'

const column = createColumnHelper()

function mapPerson(person) {
  return {
    id: String(person.numControl),
    control: String(person.numControl),
    nombre: person.nombre,
    apellido: [person.apellidoP, person.apellidoM].filter(Boolean).join(' '),
    apellidoP: person.apellidoP,
    apellidoM: person.apellidoM,
    rolPersona: person.rolPersona,
    grupo: '—',
  }
}

function StudentDirectory() {
  const [search, setSearch] = useState('')
  const [selectedId, setSelectedId] = useState(null)
  const [action, setAction] = useState(null)
  const [modifyDraft, setModifyDraft] = useState(null)
  const [studentList, setStudentList] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [actionError, setActionError] = useState('')

  useEffect(() => {
    api.getPersons().then((persons) => setStudentList(persons.filter((person) => person.rolPersona === 'Estudiante').map(mapPerson)))
      .catch((requestError) => setError(requestError.message))
      .finally(() => setLoading(false))
  }, [])

  const filtered = studentList.filter((student) => `${student.nombre} ${student.apellido} ${student.control}`.toLowerCase().includes(search.toLowerCase()))
  const selected = studentList.find((student) => student.id === selectedId)
  const directoryColumns = [
    column.display({ id: 'selection', header: 'Sel.', cell: ({ row }) => <input type="radio" name="student" checked={selectedId === row.original.id} onChange={() => setSelectedId(row.original.id)} aria-label={`Seleccionar ${row.original.nombre}`} /> }),
    column.accessor('control', { header: 'No. de control' }),
    column.accessor('nombre', { header: 'Nombre completo', cell: (info) => `${info.getValue()} ${info.row.original.apellido}` }),
    column.accessor('grupo', { header: 'Grado y grupo' }),
    column.accessor('rolPersona', { header: 'Tipo de persona' }),
  ]

  function openModify() {
    if (!selected) return
    setModifyDraft({
      nombre: selected.nombre,
      apellidoP: selected.apellidoP,
      apellidoM: selected.apellidoM,
    })
    setActionError('')
    setAction('Modificar')
  }

  async function performAction(event) {
    event.preventDefault()
    if (!selected) return
    setSaving(true)
    setActionError('')
    try {
      if (action === 'Eliminar') {
        await api.deletePerson(selected.control)
        setStudentList((current) => current.filter((student) => student.id !== selected.id))
      } else {
        const updated = await api.updatePerson(selected.control, {
          numControl: Number(selected.control),
          nombre: modifyDraft.nombre.trim(),
          apellidoP: modifyDraft.apellidoP.trim(),
          apellidoM: modifyDraft.apellidoM.trim(),
          rolPersona: selected.rolPersona,
        })
        if (updated) {
          setStudentList((current) => current.map((student) => student.id === selected.id ? mapPerson(updated) : student))
        } else {
          const refreshed = mapPerson(await api.getPerson(selected.control))
          setStudentList((current) => current.map((student) => student.id === selected.id ? refreshed : student))
        }
      }
      setAction(null)
      setSelectedId(null)
    } catch (requestError) {
      setActionError(requestError.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <ClayCard className="directory-card">
      <div className="section-heading"><div><span className="section-eyebrow">PADRÓN ESTUDIANTIL</span><h2>Administración de alumnos</h2><p>Personas consultadas desde la API.</p></div><span className="count-chip">{studentList.length} registros</span></div>
      {error && <p className="api-error" role="alert">{error}</p>}
      <div className="directory-toolbar"><input aria-label="Buscar alumno" placeholder="Buscar por nombre, apellido o control..." value={search} onChange={(event) => setSearch(event.target.value)} /><div className="student-actions"><button type="button" className="button-primary" disabled={!selected} onClick={openModify}>Modificar</button><button type="button" className="button-danger" disabled={!selected} onClick={() => { setActionError(''); setAction('Eliminar') }}>Eliminar</button></div></div>
      {loading ? <p role="status">Cargando personas desde la API…</p> : <TanStackTable data={filtered} columns={directoryColumns} emptyMessage="No hay personas que coincidan con la búsqueda." />}
      <Modal open={Boolean(action)} onClose={() => !saving && setAction(null)} eyebrow="OPERACIÓN ADMINISTRATIVA" title={`${action ?? ''} alumno`}
        footer={<><button type="button" className="button-outline" disabled={saving} onClick={() => setAction(null)}>Cancelar</button><button type="submit" form="student-action-form" className={action === 'Eliminar' ? 'button-danger' : 'button-primary'} disabled={saving}>{saving ? 'Guardando…' : action === 'Modificar' ? 'Guardar cambios' : 'Confirmar eliminación'}</button></>}>
        {selected && <form id="student-action-form" className="modal-form" onSubmit={performAction}>
          {action === 'Modificar' ? <>
            <label>Número de control<input value={selected.control} readOnly /></label>
            <label>Nombre<input required value={modifyDraft?.nombre ?? ''} onChange={(event) => setModifyDraft({ ...modifyDraft, nombre: event.target.value })} /></label>
            <label>Apellido paterno<input required value={modifyDraft?.apellidoP ?? ''} onChange={(event) => setModifyDraft({ ...modifyDraft, apellidoP: event.target.value })} /></label>
            <label>Apellido materno<input value={modifyDraft?.apellidoM ?? ''} onChange={(event) => setModifyDraft({ ...modifyDraft, apellidoM: event.target.value })} /></label>
            <div className="fingerprint-modal-grid"><FingerPrintCaptureCard numControl={selected.control} title="Huellas del alumno" /></div>
          </> : <p>¿Eliminar el registro de {selected.nombre} {selected.apellido}? La API rechazará la operación si existen datos relacionados.</p>}
          {actionError && <p className="api-error" role="alert">{actionError}</p>}
        </form>}
      </Modal>
    </ClayCard>
  )
}

function StudentRegistration() {
  const [form, setForm] = useState({ nombre: '', apellidoP: '', apellidoM: '', control: '' })
  const [lookupState, setLookupState] = useState('idle')
  const [savedControl, setSavedControl] = useState('')
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  async function lookupControl() {
    if (!/^\d+$/.test(form.control)) return
    setLookupState('loading')
    setError('')
    try {
      const person = await api.getPerson(form.control)
      setForm({
        control: String(person.numControl),
        nombre: person.nombre,
        apellidoP: person.apellidoP,
        apellidoM: person.apellidoM,
      })
      setLookupState('found')
      setSavedControl('')
    } catch (requestError) {
      if (requestError.status === 404) {
        setForm((current) => ({ ...current, nombre: '', apellidoP: '', apellidoM: '' }))
        setLookupState('new')
        return
      }
      setLookupState('idle')
      setError(requestError.message)
    }
  }

  async function saveStudent(event) {
    event.preventDefault()
    const numControl = Number(form.control)
    if (!Number.isSafeInteger(numControl) || numControl < 1) {
      setError('El número de control debe ser un entero positivo.')
      return
    }

    setSaving(true)
    setError('')
    setMessage('')
    const person = {
      numControl,
      nombre: form.nombre.trim(),
      apellidoP: form.apellidoP.trim(),
      apellidoM: form.apellidoM.trim(),
      rolPersona: 'Estudiante',
    }
    try {
      if (lookupState === 'found') {
        await api.updatePerson(numControl, person)
        setMessage('Datos del alumno actualizados.')
      } else {
        await api.createPerson(person)
        setMessage('Alumno guardado en la base de datos.')
      }
      setLookupState('found')
      setSavedControl(String(numControl))
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setSaving(false)
    }
  }

  function updateField(field, value) {
    setForm((current) => ({ ...current, [field]: value }))
    setSavedControl('')
    setMessage('')
    if (field === 'control') setLookupState('idle')
  }

  return (
    <div className="view-stack">
      <div className="page-heading"><div><span className="section-eyebrow">PADRÓN ESTUDIANTIL</span><h1>Registro del alumno</h1><p>Guarda los datos en SQL Server y solicita el enrolamiento al ESP32.</p></div><span className="count-chip">Alta de alumno</span></div>
      <div className="registration-layout">
        <ClayCard className="student-form-card">
          <div className="section-heading"><div><h2>Datos académicos</h2><p>Información general del estudiante</p></div><span className="form-step">01 <span>/ 02</span></span></div>
          <form id="student-registration-form" className="form-grid" onSubmit={saveStudent}>
            <label className="control-highlight">Número de control<input required inputMode="numeric" pattern="[0-9]+" value={form.control} onChange={(event) => updateField('control', event.target.value)} onBlur={lookupControl} placeholder="Ej. 21430099" />{lookupState === 'found' && <small className="control-found">Alumno encontrado · Datos cargados desde la API</small>}{lookupState === 'new' && <small>Control disponible para registrar</small>}</label>
            <label>Nombre(s)<input required value={form.nombre} onChange={(event) => updateField('nombre', event.target.value)} /></label>
            <label>Apellido paterno<input required value={form.apellidoP} onChange={(event) => updateField('apellidoP', event.target.value)} /></label>
            <label>Apellido materno<input value={form.apellidoM} onChange={(event) => updateField('apellidoM', event.target.value)} /></label>
          </form>
          <div className="form-footer"><span role={error ? 'alert' : 'status'}>{error || message || (lookupState === 'loading' ? 'Buscando número de control…' : 'Completa los datos y guárdalos para habilitar el enrolamiento.')}</span><button type="submit" form="student-registration-form" className="button-primary" disabled={saving || lookupState === 'loading'}>{saving ? 'Guardando…' : lookupState === 'loading' ? 'Buscando…' : lookupState === 'found' ? 'Actualizar alumno' : 'Guardar alumno'}</button></div>
        </ClayCard>
        <FingerPrintCaptureCard numControl={savedControl} enabled={Boolean(savedControl)} />
      </div>
    </div>
  )
}

export function AlumnosRegistroView({ mode = 'directory' }) {
  return mode === 'register' ? <StudentRegistration /> : <div className="view-stack"><div className="page-heading"><div><span className="section-eyebrow">ADMINISTRACIÓN ESCOLAR</span><h1>Alumnos</h1><p>Directorio académico obtenido desde la API.</p></div></div><StudentDirectory /></div>
}
