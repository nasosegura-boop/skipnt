import { ActiveESPNodes } from './ActiveESPNodes.jsx'
import { SideBarNavItems } from './SideBarNavItems.jsx'

export function Sidebar({ role, activeScreen, onNavigate }) {
  const admin = role === 'admin'
  return (
    <aside className="sidebar">
      <span className="section-eyebrow sidebar-eyebrow">Navegación</span>
      <div className="profile-card">
        <span className={`avatar${admin ? ' avatar-admin' : ''}`}>{admin ? 'CM' : 'AR'}</span>
        <span className="profile-details"><strong>{admin ? 'Dir. Carlos Méndez' : 'Mtro. Alan Reyes'}</strong><small>{admin ? 'Administrador General' : 'Docente · Matemáticas'}</small></span>
      </div>
      <SideBarNavItems role={role} activeScreen={activeScreen} onNavigate={onNavigate} />
      <ActiveESPNodes />
      <button className="sidebar-footer" type="button" disabled><span aria-hidden="true">↪</span>Cerrar sesión</button>
    </aside>
  )
}