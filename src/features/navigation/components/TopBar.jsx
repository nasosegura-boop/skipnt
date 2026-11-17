import { useEffect, useState } from 'react'

export function TopBar({ role, darkMode, onRoleChange, onThemeChange }) {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(timer)
  }, [])

  return (
    <header className="topbar">
      <a className="brand-lockup" href="#" onClick={(event) => event.preventDefault()} aria-label="Control de Asistencia ESP32">
        <span className="brand-mark" aria-hidden="true">⌁</span>
        <span><strong>Control de Asistencia ESP32</strong><small>Sistema Biométrico IoT Escolar</small></span>
      </a>
      <div className="topbar-controls">
        <div className="system-clock">
          <span className="status-dot dot-good" />
          <span><small>Hora actual del sistema</small><strong>{now.toLocaleTimeString('es-MX', { hour12: false })}</strong></span>
          <span className="clock-date">{now.toLocaleDateString('es-MX', { weekday: 'short', day: '2-digit', month: 'short' })}</span>
        </div>
        <button className="theme-switch" type="button" onClick={onThemeChange} aria-label="Cambiar tema">
          <span>{darkMode ? '☾' : '☼'}</span><span className="theme-label">Fondo claro / oscuro</span>
          <span className={`switch-track${darkMode ? ' switch-on' : ''}`}><i /></span>
        </button>
        <div className="role-switch" aria-label="Seleccionar vista">
          <button type="button" className={role === 'docente' ? 'selected' : ''} onClick={() => onRoleChange('docente')}>Docente</button>
          <button type="button" className={role === 'admin' ? 'selected' : ''} onClick={() => onRoleChange('admin')}>Administrador</button>
        </div>
      </div>
    </header>
  )
}