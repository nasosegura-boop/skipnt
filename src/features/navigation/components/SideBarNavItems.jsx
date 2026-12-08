import { NavLink } from 'react-router-dom'

const docenteItems = [
  { id: 'principal', icon: '▦', label: 'Principal' },
  { id: 'grupos', icon: '♧', label: 'Grupos' },
  { id: 'justificaciones', icon: '✓', label: 'Justificaciones' },
  { id: 'calendario', icon: '▣', label: 'Calendario' },
  { id: 'clases', icon: '◷', label: 'Clases y horarios' },
]

const adminItems = [
  ...docenteItems.filter((item) => item.id !== 'justificaciones'),
  { id: 'docentes', icon: '♙', label: 'Docentes' },
  { id: 'alumnos', icon: '♧', label: 'Alumnos' },
  { id: 'registro', icon: '◎', label: 'Registro del Alumno' },
]

export function SideBarNavItems({ role, activeScreen }) {
  const items = role === 'admin' ? adminItems : docenteItems
  return (
    <nav className="sidebar-nav" aria-label="Navegación principal">
      {items.map((item) => (
        <NavLink
          key={item.id}
          to={item.id === 'principal' ? `/${role}` : `/${role}/${item.id}`}
          end={item.id === 'principal'}
          className={({ isActive }) => `nav-item${isActive ? ' nav-active' : ''}`}
        >
          <span className="nav-icon" aria-hidden="true">{item.icon}</span><span>{item.label}</span>
          {activeScreen === item.id && <span className="nav-active-mark" />}
        </NavLink>
      ))}
    </nav>
  )
}