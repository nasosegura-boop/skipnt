import { ActiveESPNodes } from './ActiveESPNodes.jsx'
import { SideBarNavItems } from './SideBarNavItems.jsx'
import { useNavigate } from 'react-router-dom'

export function Sidebar({ role, activeScreen }) {
  const admin = role === 'admin'
  const navigate = useNavigate()
  return (
    <aside className="sidebar">
      <span className="section-eyebrow sidebar-eyebrow">Navegación</span>
      <div className="profile-card">
        <span className={`avatar${admin ? ' avatar-admin' : ''}`}>{admin ? 'CM' : 'AR'}</span>
        <span className="profile-details"><strong>{admin ? 'Dir. Carlos Méndez' : 'Mtro. Alan Reyes'}</strong><small>{admin ? 'Administrador General' : 'Docente · Matemáticas'}</small></span>
      </div>
      <SideBarNavItems role={role} activeScreen={activeScreen} />
      <ActiveESPNodes />
      <button className="sidebar-footer" type="button" onClick={() => {
        if (window.confirm('¿Deseas cerrar la sesión actual?')) navigate('/login')
      }}><span aria-hidden="true">↪</span>Cerrar sesión</button>
    </aside>
  )
}