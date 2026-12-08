import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'

export function TopBar({ role, darkMode, onThemeChange, onLogout }) {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(timer)
  }, [])

  return (
    <header className="topbar">
      <Link className="brand-lockup" to={`/${role}`} aria-label="Control de Asistencia ESP32">
        <span className="brand-mark" aria-hidden="true">⌁</span>
        <span><strong>Control de Asistencia ESP32</strong><small>Sistema Biométrico IoT Escolar</small></span>
      </Link>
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
        <button className="button-quiet" type="button" onClick={onLogout}>Cerrar sesión</button>
      </div>
    </header>
  )
}