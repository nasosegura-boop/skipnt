import { useState } from 'react'
import { recentExceptions } from '../../../shared/data/mockData.js'
import { ClayCard } from '../../../shared/components/ClayCards.jsx'
import { Modal } from '../../../shared/components/Modal.jsx'

export function ExcepcionesPanel() {
  const [open, setOpen] = useState(false)
  const [exceptions, setExceptions] = useState(recentExceptions)
  const [student, setStudent] = useState('')
  const [reason, setReason] = useState('')
  const [exceptionDate, setExceptionDate] = useState('2026-11-21')
  function save(event) {
    event.preventDefault()
    if (!student.trim() || !reason.trim() || !exceptionDate) return
    const [, month, day] = exceptionDate.split('-')
    const monthNames = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']
    const fecha = `${Number(day)} ${monthNames[Number(month) - 1]} ${exceptionDate.slice(0, 4)}`
    setExceptions((current) => [{ alumno: student.trim(), fecha, motivo: reason.trim() }, ...current])
    setStudent('')
    setReason('')
    setExceptionDate('2026-11-21')
    setOpen(false)
  }
  return (
    <ClayCard className="exceptions-panel">
      <div className="section-heading">
        <div><h3>Excepciones de llegada</h3><p>Autorizaciones registradas para este grupo</p></div>
        <button className="button-outline" type="button" onClick={() => setOpen(true)}>+ Nueva excepción</button>
      </div>
      <div className="exception-list">
        {exceptions.map((item) => <div className="exception-row" key={`${item.alumno}-${item.fecha}`}>
          <span className="exception-avatar">{item.alumno.split(' ').map((word) => word[0]).slice(0, 2).join('')}</span>
          <div><strong>{item.alumno}</strong><small>{item.motivo}</small></div>
          <time>{item.fecha}</time>
        </div>)}
      </div>
      <Modal open={open} onClose={() => setOpen(false)} eyebrow="EXCEPCIÓN DE ASISTENCIA" title="Nueva excepción"
        footer={<><button type="button" className="button-outline" onClick={() => setOpen(false)}>Cancelar</button><button type="submit" form="exception-form" className="button-primary">Registrar</button></>}>
        <form id="exception-form" className="modal-form" onSubmit={save}>
          <label>Alumno<input required value={student} onChange={(event) => setStudent(event.target.value)} placeholder="Nombre del alumno" /></label>
          <label>Día de la excepción<input required type="date" value={exceptionDate} onChange={(event) => setExceptionDate(event.target.value)} /></label>
          <label>Motivo<textarea required value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Describe la autorización" /></label>
        </form>
      </Modal>
    </ClayCard>
  )
}