import { recentExceptions } from '../../../shared/data/mockData.js'
import { ClayCard } from '../../../shared/components/ClayCards.jsx'

export function ExcepcionesPanel() {
  return (
    <ClayCard className="exceptions-panel">
      <div className="section-heading">
        <div><h3>Excepciones de llegada</h3><p>Autorizaciones registradas para este grupo</p></div>
        <button className="button-outline" type="button" disabled>+ Nueva excepción</button>
      </div>
      <div className="exception-list">
        {recentExceptions.map((item) => <div className="exception-row" key={item.alumno}>
          <span className="exception-avatar">{item.alumno.split(' ').map((word) => word[0]).slice(0, 2).join('')}</span>
          <div><strong>{item.alumno}</strong><small>{item.motivo}</small></div>
          <time>{item.fecha}</time>
        </div>)}
      </div>
    </ClayCard>
  )
}