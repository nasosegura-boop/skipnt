import { useEffect, useState } from 'react'
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom'
import { Sidebar } from '../features/navigation/components/SideBar.jsx'
import { TopBar } from '../features/navigation/components/TopBar.jsx'
import { PrincipalView } from '../features/dashboardPrincipal/index.js'
import { GruposView } from '../features/grupos/index.js'
import { CalendarioView } from '../features/calendario/index.js'
import { DocentesView } from '../features/docentes-admin/index.js'
import { AlumnosRegistroView } from '../features/alumnosRegistro/index.js'
import { LoginView } from '../features/navigation/components/LoginView.jsx'
import { ClasesView } from '../features/clases-admin/index.js'
import { JustificacionesView } from '../features/justificaciones/index.js'
import { api } from '../shared/services/apiClient.js'

function ProfileLayout({ role, user, darkMode, onThemeChange, onLogout }) {
  const { pathname } = useLocation()
  const activeScreen = pathname.split('/').filter(Boolean)[1] ?? 'principal'

  return (
    <div className={`app-shell${darkMode ? ' dark' : ''}`}>
      <div className="app-container">
        <TopBar role={role} darkMode={darkMode} onThemeChange={onThemeChange} onLogout={onLogout} />
        <div className="workspace">
          <Sidebar role={role} user={user} activeScreen={activeScreen} onLogout={onLogout} />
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

function RequireSession({ user, sessionReady, role, children }) {
  if (!sessionReady) return <main className="login-shell">Verificando sesión…</main>
  if (!user) return <Navigate to="/login" replace />
  if (user.role !== role) return <Navigate to={`/${user.role}`} replace />
  return children
}

async function hydrateUser(user) {
  let numControl = Number(user.numControl ?? user.username)
  if (!Number.isSafeInteger(numControl)) {
    const accounts = await api.getUsers()
    const account = accounts.find((item) => item.nombreUsuario.toLowerCase() === user.username.toLowerCase())
    numControl = Number(account?.numCont_Usuario)
  }
  if (!Number.isSafeInteger(numControl)) return user
  if (user.fullName) return { ...user, numControl }

  const person = await api.getPerson(numControl)
  const fullName = [person.nombre, person.apellidoP, person.apellidoM].filter(Boolean).join(' ')
  return { ...user, numControl, fullName }
}

function AppRoutes({ darkMode, onThemeChange }) {
  const [user, setUser] = useState(null)
  const [sessionReady, setSessionReady] = useState(false)

  useEffect(() => {
    let active = true
    api.getCurrentUser()
      .then(hydrateUser)
      .then((currentUser) => {
        if (active) setUser(currentUser)
      })
      .catch((error) => {
        if (error.status !== 401) console.error('No se pudo recuperar la sesión:', error)
      })
      .finally(() => {
        if (active) setSessionReady(true)
      })
    return () => { active = false }
  }, [])

  async function signOut() {
    try {
      await api.logout()
      setUser(null)
    } catch (error) {
      console.error('No se pudo cerrar la sesión:', error)
      window.alert('No se pudo cerrar la sesión. Verifica que la API esté disponible.')
    }
  }

  async function handleLogin(loginUser) {
    const currentUser = await hydrateUser(loginUser)
    setUser(currentUser)
    return currentUser
  }

  const loginPage = !sessionReady
    ? <main className="login-shell">Verificando sesión…</main>
    : user
      ? <Navigate to={`/${user.role}`} replace />
      : <LoginView onLogin={handleLogin} />
  const defaultPage = !sessionReady
    ? <main className="login-shell">Verificando sesión…</main>
    : <Navigate to={user ? `/${user.role}` : '/login'} replace />

  return (
    <Routes>
      <Route path="/" element={defaultPage} />
      <Route path="/login" element={loginPage} />
      <Route path="/docente" element={
        <RequireSession user={user} sessionReady={sessionReady} role="docente">
          <ProfileLayout role="docente" user={user} darkMode={darkMode} onThemeChange={onThemeChange} onLogout={signOut} />
        </RequireSession>
      }>
        <Route index element={<PrincipalView role="docente" teacherName={user?.fullName} />} />
        <Route path="grupos" element={<GruposView role="docente" numControl={user?.numControl} />} />
        <Route path="justificaciones" element={<JustificacionesView />} />
        <Route path="calendario" element={<CalendarioView />} />
        <Route path="clases" element={<ClasesView role="docente" numControl={user?.numControl} />} />
      </Route>
      <Route path="/admin" element={
        <RequireSession user={user} sessionReady={sessionReady} role="admin">
          <ProfileLayout role="admin" user={user} darkMode={darkMode} onThemeChange={onThemeChange} onLogout={signOut} />
        </RequireSession>
      }>
        <Route index element={<PrincipalView role="admin" />} />
        <Route path="grupos" element={<GruposView role="admin" numControl={user?.numControl} />} />
        <Route path="calendario" element={<CalendarioView />} />
        <Route path="clases" element={<ClasesView />} />
        <Route path="docentes" element={<DocentesView />} />
        <Route path="alumnos" element={<AlumnosRegistroView mode="directory" />} />
        <Route path="registro" element={<AlumnosRegistroView mode="register" />} />
      </Route>
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  )
}

export default function App() {
  const [darkMode, setDarkMode] = useState(false)

  const onThemeChange = () => setDarkMode((current) => !current)

  return (
    <BrowserRouter>
      <AppRoutes darkMode={darkMode} onThemeChange={onThemeChange} />
    </BrowserRouter>
  )
}
