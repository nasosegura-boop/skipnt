import { useEffect, useState } from 'react'
import { api } from '../../../shared/services/apiClient.js'
import { ClayCard } from '../../../shared/components/ClayCards.jsx'

function hermosilloDate() {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Hermosillo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date())
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]))
  return `${values.year}-${values.month}-${values.day}`
}

function studentName(student) {
  return [student.nombre, student.apellidoP, student.apellidoM].filter(Boolean).join(' ')
}

export function JustificarAlumnoCard({ classes = [] }) {
  const [classKey, setClassKey] = useState('')
  const [students, setStudents] = useState([])
  const [studentControl, setStudentControl] = useState('')
  const [date, setDate] = useState(hermosilloDate)
  const [reason, setReason] = useState('')
  const [studentsLoading, setStudentsLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [studentsError, setStudentsError] = useState('')
  const [submitError, setSubmitError] = useState('')
  const [success, setSuccess] = useState('')
  const today = hermosilloDate()
  const hasSelectedClass = classes.some((classItem) => classItem.clave === classKey)

  useEffect(() => {
    if (!hasSelectedClass) setClassKey(classes[0]?.clave ?? '')
  }, [classes, hasSelectedClass])

  useEffect(() => {
    let active = true
    setStudents([])
    setStudentControl('')
    setStudentsError('')

    if (!classKey) {
      setStudentsLoading(false)
      return () => { active = false }
    }

    setStudentsLoading(true)
    api.getClassStudents(classKey)
      .then((items) => {
        if (!active) return
        setStudents(items)
        setStudentControl(String(items[0]?.numControl ?? ''))
      })
      .catch((error) => {
        if (active) setStudentsError(error.message)
      })
      .finally(() => {
        if (active) setStudentsLoading(false)
      })

    return () => { active = false }
  }, [classKey])

  async function submit(event) {
    event.preventDefault()
    setSubmitError('')
    setSuccess('')
    setSaving(true)
    try {
      await api.justifyAttendance({
        codigoClase: classKey,
        numControl: Number(studentControl),
        fecha: date,
        motivo: reason.trim(),
      })
      setReason('')
      setSuccess('La justificación quedó registrada.')
    } catch (error) {
      setSubmitError(error.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <ClayCard className="student-form-card">
      <div className="section-heading">
        <div>
          <span className="section-eyebrow">ASISTENCIA</span>
          <h2>Justificar a un alumno</h2>
          <p>Solo puedes justificar alumnos inscritos en tus clases. La fecha debe corresponder al día programado.</p>
        </div>
      </div>
      {classes.length === 0
        ? <p role="status">No tienes clases asignadas para justificar alumnos.</p>
        : (
          <form className="modal-form" onSubmit={submit}>
            <label>Clase
              <select required value={classKey} onChange={(event) => {
                setClassKey(event.target.value)
                setSuccess('')
                setSubmitError('')
              }}>
                {classes.map((classItem) => <option key={classItem.clave} value={classItem.clave}>{classItem.clave} · {classItem.nombre}</option>)}
              </select>
            </label>
            <label>Alumno
              <select required value={studentControl} onChange={(event) => setStudentControl(event.target.value)} disabled={studentsLoading || students.length === 0}>
                {students.length === 0 && <option value="">{studentsLoading ? 'Consultando alumnos…' : 'No hay alumnos inscritos'}</option>}
                {students.map((student) => (
                  <option key={student.numControl} value={student.numControl}>
                    {studentName(student)} · {student.numControl}
                  </option>
                ))}
              </select>
            </label>
            <label>Fecha de la falta
              <input type="date" required value={date} max={today} onChange={(event) => setDate(event.target.value)} />
            </label>
            <label>Motivo
              <textarea required maxLength={500} rows={3} value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Describe brevemente el motivo de la justificación." />
            </label>
            <p className="form-hint">Una falta existente cambiará a Justificada. Si no hay asistencia registrada para esa fecha, se creará un registro Justificada. Una asistencia o retardo existente no se modificará.</p>
            {studentsError && <p className="api-error" role="alert">{studentsError}</p>}
            {submitError && <p className="api-error" role="alert">{submitError}</p>}
            {success && <p className="form-success" role="status">{success}</p>}
            <button type="submit" className="button-primary" disabled={saving || studentsLoading || !classKey || !studentControl || !date || !reason.trim()}>
              {saving ? 'Guardando…' : 'Registrar justificación'}
            </button>
          </form>
        )}
    </ClayCard>
  )
}
