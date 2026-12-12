import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import PageShell from '../components/PageShell.jsx'
import AuthLayout from '../components/AuthLayout.jsx'
import RoleToggle from '../components/RoleToggle.jsx'
import { useAuth, homeFor } from '../context/AuthContext.jsx'
import loginHero from '../assets/login-hero.jpg'

export default function Login() {
  const { login, loading, error } = useAuth()
  const navigate = useNavigate()
  const [role, setRole] = useState('traveler') // only changes the subtitle
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  async function handleSubmit(e) {
    e.preventDefault()
    const res = await login({ email, password })
    if (res.ok) navigate(homeFor(res.user.role))
  }

  return (
    <PageShell overlap>
      <AuthLayout heroSide="right" heroImage={loginHero}>
        <form onSubmit={handleSubmit}>
             <RoleToggle value={role} onChange={setRole} />

          <h1>Welcome back 👋</h1>
          <p className="sub">
            {role === 'organizer'
              ? 'Log in to draft and manage your trips.'
              : 'Log in to continue planning travel around your needs.'}
          </p>

          <div className="field">
            <label htmlFor="login-email">Email</label>
            <input id="login-email" name="email" type="email" autoComplete="username" inputMode="email" autoCapitalize="none" spellCheck={false} required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Enter your email" />
          </div>
          <div className="field">
            <label htmlFor="login-password">Password</label>
            <input id="login-password" name="password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Enter your password" />
          </div>

          {error && <p className="error-text">{error}</p>}

          <button className="btn-primary" type="submit" disabled={loading}>
            {loading ? 'Logging in…' : 'Log in'}
          </button>

          <p className="foot-note">
            Need an account? <Link className="link" to="/register">Register</Link>
          </p>
        </form>
      </AuthLayout>
    </PageShell>
  )
}
