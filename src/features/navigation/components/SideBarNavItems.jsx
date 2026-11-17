const docenteItems = [
  { id: 'principal', icon: '▦', label: 'Principal' },
  { id: 'grupos', icon: '♧', label: 'Grupos' },
  { id: 'calendario', icon: '▣', label: 'Calendario' },
]

const adminItems = [
  ...docenteItems,
  { id: 'docentes', icon: '♙', label: 'Docentes' },
  { id: 'salones', icon: '⌂', label: 'Salones' },
  { id: 'alumnos', icon: '♧', label: 'Alumnos' },
  { id: 'registro', icon: '◎', label: 'Registro del Alumno' },
]

export function SideBarNavItems({ role, activeScreen, onNavigate }) {
  const items = role === 'admin' ? adminItems : docenteItems
  return (
    <nav className="sidebar-nav" aria-label="Navegación principal">
      {items.map((item) => (
        <button key={item.id} type="button" onClick={() => onNavigate(item.id)} className={`nav-item${activeScreen === item.id ? ' nav-active' : ''}`}>
          <span className="nav-icon" aria-hidden="true">{item.icon}</span><span>{item.label}</span>
          {activeScreen === item.id && <span className="nav-active-mark" />}
        </button>
      ))}
    </nav>
  )
}