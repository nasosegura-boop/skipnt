import { useState } from 'react'
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom'
import { Sidebar } from '../features/navigation/components/SideBar.jsx'
import { TopBar } from '../features/navigation/components/TopBar.jsx'
import { PrincipalView } from '../features/dashboardPrincipal/index.js'
import { GruposView } from '../features/grupos/index.js'
import { CalendarioView } from '../features/calendario/index.js'
import { DocentesView } from '../features/docentes-admin/index.js'
import { AlumnosRegistroView } from '../features/alumnosRegistro/index.js'
import { LoginView } from '../features/navigation/components/LoginView.jsx'

function ProfileLayout({ role, darkMode, onThemeChange }) {
  const { pathname } = useLocation()
  const activeScreen = pathname.split('/').filter(Boolean)[1] ?? 'principal'

  return (
    <div className={`app-shell${darkMode ? ' dark' : ''}`}>
      <div className="app-container">
        <TopBar role={role} darkMode={darkMode} onThemeChange={onThemeChange} />
        <div className="workspace">
          <Sidebar role={role} activeScreen={activeScreen} />
          <main className="main-content">
            <Outlet />
            <p className="prototype-note">
              <span className="status-dot dot-warning" />
              Directorio, asistencia reciente y huellas conectan con la API · otras vistas conservan datos de muestra
            </p>
          </main>
        </div>
      </div>
    </div>
  )
}

export default function App() {
  const [darkMode, setDarkMode] = useState(false)

  const onThemeChange = () => setDarkMode((current) => !current)

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="/login" element={<LoginView />} />
        <Route path="/docente" element={<ProfileLayout role="docente" darkMode={darkMode} onThemeChange={onThemeChange} />}>
          <Route index element={<PrincipalView />} />
          <Route path="grupos" element={<GruposView role="docente" />} />
          <Route path="calendario" element={<CalendarioView />} />
        </Route>
        <Route path="/admin" element={<ProfileLayout role="admin" darkMode={darkMode} onThemeChange={onThemeChange} />}>
          <Route index element={<PrincipalView />} />
          <Route path="grupos" element={<GruposView role="admin" />} />
          <Route path="calendario" element={<CalendarioView />} />
          <Route path="docentes" element={<DocentesView />} />
          <Route path="alumnos" element={<AlumnosRegistroView mode="directory" />} />
          <Route path="registro" element={<AlumnosRegistroView mode="register" />} />
        </Route>
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
