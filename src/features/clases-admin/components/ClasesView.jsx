import { useEffect, useState } from 'react'
import { api } from '../../../shared/services/apiClient.js'
import { ClayCard } from '../../../shared/components/ClayCards.jsx'
import { Modal } from '../../../shared/components/Modal.jsx'

const weekdays = [
  { value: 'Sunday', label: 'Domingo' },
  { value: 'Monday', label: 'Lunes' },
  { value: 'Tuesday', label: 'Martes' },
  { value: 'Wednesday', label: 'Miércoles' },
  { value: 'Thursday', label: 'Jueves' },
  { value: 'Friday', label: 'Viernes' },
  { value: 'Saturday', label: 'Sábado' },
]

function emptyDraft() {
  return {
    clave: '',
    carrera: '',
    nombre: '',
    aula: '',
    diaSemana: 'Monday',
    horaInicio: '08:00',
    horaFinal: '09:00',
    horaLimitePresente: '08:10',
    bloqueo: false,
    esp_Dispositivo: '',
    num_Docente: '',
  }
}

function formatTime(value) {
  return value?.slice(0, 5) ?? ''
}

function timeToMinutes(value) {
  const [hours, minutes] = value.split(':').map(Number)
  return hours * 60 + minutes
}

function minutesToTime(value) {
  const hours = Math.floor(value / 60) % 24
  const minutes = value % 60
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`
}

function getPresentUntil(classItem) {
  return minutesToTime(timeToMinutes(formatTime(classItem.horaInicio)) + (classItem.toleranciaLlegadaMin ?? 10))
}

function classDay(value) {
  return weekdays.find((day) => day.value === value)?.label ?? value
}

export function ClasesView({ role = 'admin', numControl }) {
  const isTeacher = role === 'docente'
  const [classes, setClasses] = useState([])
  const [devices, setDevices] = useState([])
  const [teachers, setTeachers] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [saveError, setSaveError] = useState('')
  const [saving, setSaving] = useState(false)
  const [modalMode, setModalMode] = useState(null)
  const [draft, setDraft] = useState(emptyDraft)

  useEffect(() => {
    let active = true
    setLoading(true)
    setLoadError('')

    const loadData = isTeacher
      ? api.getClasses().then((allClasses) => {
        if (!active) return
        setClasses(allClasses.filter((item) => Number(item.num_Docente) === Number(numControl)))
      })
      : Promise.all([api.getClasses(), api.getDevices(), api.getPersons()])
        .then(([nextClasses, nextDevices, people]) => {
          if (!active) return
          setClasses(nextClasses)
          setDevices(nextDevices)
          setTeachers(people.filter((person) => person.rolPersona === 'Maestro'))
        })

    loadData
      .catch((error) => {
        if (active) setLoadError(error.message)
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [isTeacher, numControl])

  function openCreate() {
    const firstTeacher = teachers[0]
    const firstDevice = devices[0]
    setDraft({
      ...emptyDraft(),
      esp_Dispositivo: firstDevice ? String(firstDevice.espID) : '',
      num_Docente: firstTeacher ? String(firstTeacher.numControl) : '',
    })
    setSaveError('')
    setModalMode('create')
  }

  function openEdit(classItem) {
    setDraft({
      clave: classItem.clave,
      carrera: classItem.carrera,
      nombre: classItem.nombre,
      aula: classItem.aula,
      diaSemana: classItem.diaSemana,
      horaInicio: formatTime(classItem.horaInicio),
      horaFinal: formatTime(classItem.horaFinal),
      horaLimitePresente: getPresentUntil(classItem),
      bloqueo: classItem.bloqueo,
      esp_Dispositivo: String(classItem.esp_Dispositivo),
      num_Docente: String(classItem.num_Docente),
    })
    setSaveError('')
    setModalMode('edit')
  }

  function updateDraft(field, value) {
    setDraft((current) => {
      if (field !== 'horaInicio') return { ...current, [field]: value }

      const currentTolerance = timeToMinutes(current.horaLimitePresente) - timeToMinutes(current.horaInicio)
      const tolerance = Number.isFinite(currentTolerance) ? Math.max(0, Math.min(30, currentTolerance)) : 10
      return {
        ...current,
        horaInicio: value,
        horaLimitePresente: minutesToTime(timeToMinutes(value) + tolerance),
      }
    })
  }

  async function saveClass(event) {
    event.preventDefault()
    setSaveError('')
    const startMinutes = timeToMinutes(draft.horaInicio)
    const endMinutes = timeToMinutes(draft.horaFinal)
    const presentUntilMinutes = timeToMinutes(draft.horaLimitePresente)

    if (endMinutes <= startMinutes) {
      setSaveError('La hora final debe ser posterior a la hora de inicio.')
      return
    }
    if (presentUntilMinutes < startMinutes ||
        presentUntilMinutes > startMinutes + 30 ||
        presentUntilMinutes > endMinutes) {
      setSaveError('La hora límite para Presente debe estar entre el inicio y el fin de la clase, y dentro de los primeros 30 minutos.')
      return
    }

    setSaving(true)
    const sharedData = {
      carrera: draft.carrera.trim(),
      aula: draft.aula.trim(),
      diaSemana: draft.diaSemana,
      horaInicio: `${draft.horaInicio}:00`,
      horaFinal: `${draft.horaFinal}:00`,
      toleranciaLlegadaMin: presentUntilMinutes - startMinutes,
      bloqueo: draft.bloqueo,
      num_Docente: Number(draft.num_Docente),
    }

    try {
      if (modalMode === 'create') {
        await api.createClass({
          ...sharedData,
          clave: draft.clave.trim().toUpperCase(),
          nombre: draft.nombre.trim(),
          esp_Dispositivo: Number(draft.esp_Dispositivo),
        })
      } else if (isTeacher) {
        await api.updateClass(draft.clave, {
          toleranciaLlegadaMin: presentUntilMinutes - startMinutes,
        })
      } else {
        await api.updateClass(draft.clave, sharedData)
      }

      const refreshedClasses = await api.getClasses()
      setClasses(isTeacher
        ? refreshedClasses.filter((item) => Number(item.num_Docente) === Number(numControl))
        : refreshedClasses)
      setModalMode(null)
    } catch (error) {
      setSaveError(error.message)
    } finally {
      setSaving(false)
    }
  }

  const editing = modalMode === 'edit'
  const selectedDevice = devices.find((device) => device.espID === Number(draft.esp_Dispositivo))

  return (
    <div className="view-stack">
      <div className="page-heading">
        <div>
          <span className="section-eyebrow">CONFIGURACIÓN DEL ESP32</span>
          <h1>{isTeacher ? 'Mis clases y horarios' : 'Clases y horarios'}</h1>
          <p>{isTeacher
            ? 'Ajusta la hora límite de llegada puntual de tus clases asignadas.'
            : 'Programa el horario que la API usa para autorizar GPIO 18.'}</p>
        </div>
        {!isTeacher && <button type="button" className="button-primary" onClick={openCreate}>＋ Crear clase</button>}
      </div>

      <p className="class-schedule-note">
        La validación usa la zona horaria de Hermosillo: permite desde 15 minutos antes del inicio hasta la hora final. Configura la hora límite para marcar Presente; después se considera Retardo hasta 30 minutos después del inicio y luego Falta.
      </p>
      {loadError && <p className="api-error" role="alert">{loadError}</p>}
      {loading && <p role="status">Cargando clases, dispositivos y docentes…</p>}
      {!loading && !classes.length && !loadError && <p role="status">
        {isTeacher ? 'No tienes clases asignadas.' : 'Aún no hay clases. Crea una para empezar las pruebas.'}
      </p>}

      <div className="class-schedule-list">
        {classes.map((classItem) => (
          <ClayCard className="class-schedule-card" key={classItem.clave}>
            <div className="class-schedule-card-heading">
              <div>
                <span className="section-eyebrow">{classItem.clave}</span>
                <h2>{classItem.nombre}</h2>
                <p>{classItem.carrera} · {classItem.aula || 'Sin aula'}</p>
              </div>
              <span className={`class-lock-status${classItem.bloqueo ? ' is-blocked' : ''}`}>
                {classItem.bloqueo ? 'Bloqueada' : 'Activa'}
              </span>
            </div>
            <div className="class-schedule-details">
              <span><strong>Día:</strong> {classDay(classItem.diaSemana)}</span>
              <span><strong>Horario:</strong> {formatTime(classItem.horaInicio)}–{formatTime(classItem.horaFinal)}</span>
              <span><strong>Presente hasta:</strong> {getPresentUntil(classItem)}</span>
              <span><strong>Tolerancia:</strong> {classItem.toleranciaLlegadaMin ?? 10} min</span>
              <span><strong>ESP32:</strong> {classItem.esp_Dispositivo}</span>
            </div>
            <button type="button" className="button-outline" onClick={() => openEdit(classItem)}>
              {isTeacher ? 'Ajustar hora límite' : 'Editar horario'}
            </button>
          </ClayCard>
        ))}
      </div>

      <Modal
        open={Boolean(modalMode)}
        onClose={() => !saving && setModalMode(null)}
        eyebrow={editing ? (isTeacher ? 'HORA LÍMITE DE ASISTENCIA' : 'ACTUALIZAR HORARIO') : 'NUEVO REGISTRO'}
        title={editing ? `${isTeacher ? 'Ajustar' : 'Editar'} · ${draft.clave}` : 'Crear clase'}
        footer={<>
          <button type="button" className="button-outline" disabled={saving} onClick={() => setModalMode(null)}>Cancelar</button>
          <button type="submit" form="class-schedule-form" className="button-primary" disabled={saving}>
            {saving ? 'Guardando…' : editing ? (isTeacher ? 'Guardar hora límite' : 'Guardar horario') : 'Crear clase'}
          </button>
        </>}
      >
        <form id="class-schedule-form" className="modal-form" onSubmit={saveClass}>
          {isTeacher ? <>
            <label>Clase<input disabled value={`${draft.clave} · ${draft.nombre}`} /></label>
            <label>Horario<input disabled value={`${classDay(draft.diaSemana)} · ${draft.horaInicio}–${draft.horaFinal}`} /></label>
          </> : <>
            {!editing && <>
              <label>Clave<input required pattern="[A-Z]{3}-[0-9]{3}" title="Usa el formato AAA-000" value={draft.clave} onChange={(event) => updateDraft('clave', event.target.value.toUpperCase())} placeholder="Ej. TST-001" /></label>
              <label>Nombre<input required value={draft.nombre} onChange={(event) => updateDraft('nombre', event.target.value)} placeholder="Ej. Clase de prueba" /></label>
              <label>Carrera<input required value={draft.carrera} onChange={(event) => updateDraft('carrera', event.target.value)} /></label>
              <label>Aula<input required value={draft.aula} onChange={(event) => updateDraft('aula', event.target.value)} placeholder="Ej. A-1" /></label>
              <label>ESP32<select required value={draft.esp_Dispositivo} onChange={(event) => updateDraft('esp_Dispositivo', event.target.value)}><option value="">Selecciona un dispositivo</option>{devices.map((device) => <option key={device.espID} value={device.espID}>ESP-{device.espID} · {device.ubicacion || 'Sin ubicación'}</option>)}</select></label>
            </>}
            {editing && <label>Dispositivo asociado<input disabled value={`ESP-${draft.esp_Dispositivo}${selectedDevice?.ubicacion ? ` · ${selectedDevice.ubicacion}` : ''}`} /></label>}
            <label>Docente<select required value={draft.num_Docente} onChange={(event) => updateDraft('num_Docente', event.target.value)}><option value="">Selecciona un docente</option>{teachers.map((teacher) => <option key={teacher.numControl} value={teacher.numControl}>{teacher.nombre} {teacher.apellidoP} · {teacher.numControl}</option>)}</select></label>
            <label>Día<select required value={draft.diaSemana} onChange={(event) => updateDraft('diaSemana', event.target.value)}>{weekdays.map((day) => <option key={day.value} value={day.value}>{day.label}</option>)}</select></label>
            <label>Hora de inicio<input required type="time" value={draft.horaInicio} onChange={(event) => updateDraft('horaInicio', event.target.value)} /></label>
            <label>Hora final<input required type="time" value={draft.horaFinal} onChange={(event) => updateDraft('horaFinal', event.target.value)} /></label>
          </>}
          <label>Hora límite para marcar Presente<input required type="time" value={draft.horaLimitePresente} onChange={(event) => updateDraft('horaLimitePresente', event.target.value)} /></label>
          {!isTeacher && <label>Estado<select value={String(draft.bloqueo)} onChange={(event) => updateDraft('bloqueo', event.target.value === 'true')}><option value="false">Activa / sin bloqueo</option><option value="true">Bloqueada</option></select></label>}
          {saveError && <p className="api-error class-schedule-form-error" role="alert">{saveError}</p>}
          {!devices.length && !editing && <p className="api-error class-schedule-form-error" role="alert">Registra primero un dispositivo ESP32 para asociarlo a la clase.</p>}
          {!isTeacher && !teachers.length && <p className="api-error class-schedule-form-error" role="alert">Registra primero una persona con rol Maestro.</p>}
        </form>
      </Modal>
    </div>
  )
}
