import { useState } from 'react'
import { Sidebar } from '../features/navigation/components/SideBar.jsx'
import { TopBar } from '../features/navigation/components/TopBar.jsx'
import { PrincipalView } from '../features/dashboardPrincipal/index.js'
import { GruposView } from '../features/grupos/index.js'
import { CalendarioView } from '../features/calendario/index.js'
import { DocentesView } from '../features/docentes-admin/index.js'
import { SalonesView } from '../features/salones-admin/index.js'
import { AlumnosRegistroView } from '../features/alumnosRegistro/index.js'

export default function App() {
  const [role, setRole] = useState('docente')
  const [activeScreen, setActiveScreen] = useState('principal')
  const [darkMode, setDarkMode] = useState(false)
  const Screen = activeScreen === 'grupos'
    ? GruposView
    : activeScreen === 'calendario'
      ? CalendarioView
      : activeScreen === 'docentes'
        ? DocentesView
        : activeScreen === 'salones'
          ? SalonesView
          : activeScreen === 'alumnos' || activeScreen === 'registro'
            ? AlumnosRegistroView
            : PrincipalView

  function changeRole(nextRole) {
    setRole(nextRole)
    setActiveScreen('principal')
  }

  return (
    <div className={`app-shell${darkMode ? ' dark' : ''}`}>
      <div className="app-container">
        <TopBar
          role={role}
          darkMode={darkMode}
          onRoleChange={changeRole}
          onThemeChange={() => setDarkMode((current) => !current)}
        />
        <div className="workspace">
          <Sidebar role={role} activeScreen={activeScreen} onNavigate={setActiveScreen} />
          <main className="main-content">
            <Screen mode={activeScreen === 'registro' ? 'register' : 'directory'} />
            <p className="prototype-note">
              <span className="status-dot dot-warning" />
              Prototipo visual · Información de ejemplo, sin conexión a dispositivos ni almacenamiento
            </p>
          </main>
        </div>
      </div>
    </div>
  )
}
