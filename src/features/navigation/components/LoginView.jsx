import { useState } from 'react'
import { useNavigate } from 'react-router-dom'

export function LoginView() {
  const navigate = useNavigate()
  const [hasError, setHasError] = useState(false)

  function signIn(event) {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    const username = String(formData.get('username') ?? '').trim().toLowerCase()
    const password = formData.get('password')
    const rolesByUsername = { admin: 'admin', docente: 'docente' }
    const role = rolesByUsername[username]

    if (role && password === '12345678') {
      navigate(`/${role}`)
      return
    }

    setHasError(true)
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
          {hasError && <p className="login-error" role="alert">Usuario o contraseña incorrectos.</p>}
          <button type="submit" className="button-primary login-submit">Iniciar sesión <span aria-hidden="true">→</span></button>
        </form>
        <p className="login-note"><span className="status-dot dot-good" /> Acceso de demostración · Admin o Docente</p>
      </section>
      <span className="login-footer">Skipn't · Control Inteligente</span>
    </main>
  )
}
