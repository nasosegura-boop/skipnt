import { ActiveESPNodes } from './ActiveESPNodes.jsx'
import { SideBarNavItems } from './SideBarNavItems.jsx'

export function Sidebar({ role, user, activeScreen, onLogout }) {
  const admin = role === 'admin'
  const displayName = user?.fullName
    ? `${admin ? 'Dir.' : 'Mtro.'} ${user.fullName}`
    : admin ? 'Dir. Carlos Méndez' : 'Mtro. Alan Reyes'
  const initials = (user?.fullName ?? (admin ? 'Carlos Méndez' : 'Alan Reyes'))
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')

  return (
    <aside className="sidebar">
      <span className="section-eyebrow sidebar-eyebrow">Navegación</span>
      <div className="profile-card">
        <span className={`avatar${admin ? ' avatar-admin' : ''}`}>{initials}</span>
        <span className="profile-details"><strong>{displayName}</strong><small>{admin ? 'Administrador' : `Docente · Control ${user?.numControl ?? ''}`}</small></span>
      </div>
      <SideBarNavItems role={role} activeScreen={activeScreen} />
      <ActiveESPNodes />
      <button className="sidebar-footer" type="button" onClick={() => {
        if (window.confirm('¿Deseas cerrar la sesión actual?')) onLogout()
      }}><span aria-hidden="true">↪</span>Cerrar sesión</button>
    </aside>
  )
}