import { useState } from 'react'
import { activeClasses } from '../../../shared/data/mockData.js'
import { ClayCard } from '../../../shared/components/ClayCards.jsx'
import { StatusBadge } from '../../../shared/components/StatusBadge.jsx'

export function ClasesJustoAhora() {
  const [index, setIndex] = useState(0)
  const activeClass = activeClasses[index]
  const previous = () => setIndex((current) => (current - 1 + activeClasses.length) % activeClasses.length)
  const next = () => setIndex((current) => (current + 1) % activeClasses.length)
  return (
    <ClayCard className="live-classes-card">
      <div className="section-heading">
        <div><h2>Clases justo ahora</h2><p>Actividad en este bloque horario</p></div>
        <div className="carousel-controls"><button type="button" onClick={previous} aria-label="Anterior">‹</button><span>{index + 1} / {activeClasses.length}</span><button type="button" onClick={next} aria-label="Siguiente">›</button></div>
      </div>
      <div className="live-class">
        <div className="live-class-top"><span className="live-pulse" />En curso <span className="live-time">10:00 – 11:00</span></div>
        <h3>{activeClass.grupo}</h3>
        <div className="class-detail"><span>Docente</span><strong>{activeClass.docente}</strong></div>
        <div className="class-detail"><span>Aula</span><strong>{activeClass.aula}</strong></div>
        <div className="last-entry">
          <div><span>Último alumno en entrar</span><strong>{activeClass.ultimoAlumno}</strong></div>
          <StatusBadge status="Asistencia" />
        </div>
      </div>
      <div className="class-overview">
        <span className="section-eyebrow">Próxima clase</span>
        <strong>{activeClasses[1].grupo}</strong>
        <span>{activeClasses[1].aula} · 11:00</span>
      </div>
    </ClayCard>
  )
}