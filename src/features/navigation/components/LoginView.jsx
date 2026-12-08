import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../../../shared/services/apiClient.js'

export function LoginView({ onLogin }) {
  const navigate = useNavigate()
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  async function signIn(event) {
    event.preventDefault()
    setError('')
    setIsSubmitting(true)
    const formData = new FormData(event.currentTarget)
    const username = String(formData.get('username') ?? '').trim()
    const password = String(formData.get('password') ?? '')

    try {
      const user = await api.login({ nombreusuario: username, contrasena: password })
      const currentUser = await onLogin(user)
      navigate(`/${currentUser?.role ?? user.role}`, { replace: true })
    } catch (loginError) {
      setError(loginError.status === 401
        ? 'Usuario o contraseña incorrectos.'
        : 'No se pudo conectar con el servidor. Verifica que la API esté encendida.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main className="login-shell">
      <section className="clay-card login-card">
        <header className="login-brand">
          <span className="login-brand-mark" aria-hidden="true">⌁</span>
          <div><h1>Skipn't</h1><p>Control Inteligente</p></div>
        </header>
        <div className="login-heading">
          <span className="section-eyebrow">BIENVENIDO</span>
          <h2>Iniciar sesión</h2>
          <p>Ingresa tus datos para acceder al sistema.</p>
        </div>
        <form className="login-form" onSubmit={signIn}>
          <label>Usuario<input autoComplete="username" name="username" required placeholder="Tu usuario" /></label>
          <label>Contraseña<input autoComplete="current-password" name="password" type="password" required placeholder="Tu contraseña" /></label>
          {error && <p className="login-error" role="alert">{error}</p>}
          <button type="submit" className="button-primary login-submit" disabled={isSubmitting}>
            {isSubmitting ? 'Verificando…' : 'Iniciar sesión'} <span aria-hidden="true">→</span>
          </button>
        </form>
        <p className="login-note"><span className="status-dot dot-good" /> Acceso validado por el servidor</p>
      </section>
      <span className="login-footer">Skipn't · Control Inteligente</span>
    </main>
  )
}
