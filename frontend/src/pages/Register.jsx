import { useState } from 'react'
import { useNavigate, useSearchParams, Link } from 'react-router-dom'
import PageShell from '../components/PageShell.jsx'
import AuthLayout from '../components/AuthLayout.jsx'
import RoleToggle from '../components/RoleToggle.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import registerHero from '../assets/register-hero.webp'

// same rules as the backend (validators/signupValidator.js)
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/
function isValidPhone(value) {
  if (!/^\+?[0-9\s\-.()]+$/.test(value)) return false
  const digits = value.replace(/\D/g, '')
  return digits.length >= 8 && digits.length <= 15
}

const PASSWORD_RULES = [
  { key: 'length', label: 'At least 8 characters', test: (pw) => pw.length >= 8 },
  { key: 'upper', label: 'One uppercase letter', test: (pw) => /[A-Z]/.test(pw) },
  { key: 'number', label: 'One number', test: (pw) => /[0-9]/.test(pw) },
  { key: 'special', label: 'One special character', test: (pw) => /[^A-Za-z0-9]/.test(pw) },
]

export default function Register() {
  const { register, loading, error, clearError } = useAuth()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const isAgency = params.get('role') === 'agency'
  const [agency_name, setAgencyName] = useState('')
  const [city, setCity] = useState('')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [phone_number, setPhoneNumber] = useState('')
  const [password, setPassword] = useState('')
  const [passwordFocused, setPasswordFocused] = useState(false)
  const [formError, setFormError] = useState('')

  const passwordChecks = PASSWORD_RULES.map((rule) => ({ ...rule, met: rule.test(password) }))
  const passwordValid = passwordChecks.every((rule) => rule.met)

  async function handleSubmit(e) {
    e.preventDefault()
    setFormError('')
    if (!EMAIL_PATTERN.test(email.trim())) {
      setFormError('Enter a valid email address, like name@example.com.')
      return
    }
    if (!isValidPhone(phone_number.trim())) {
      setFormError('Enter a valid phone number, like +212 6 12 34 56 78.')
      return
    }
    if (!passwordValid) {
      setPasswordFocused(true)
      return
    }
    if (isAgency) {
      const res = await register({ role: 'organizer', agency_name, contact_name: name, city, phone: phone_number, email, password })
      if (res.ok) navigate('/organizer/new')
      return
    }
    const res = await register({ role: 'traveler', name, email, phone_number, password })
    if (res.ok) navigate('/accessibility-profile')
  }

  function switchRole(next) {
    clearError()
    setFormError('')
    setParams(next === 'organizer' ? { role: 'agency' } : {}, { replace: true })
  }

  return (
    <PageShell overlap>
      <AuthLayout heroSide="left" heroImage={registerHero}>
        <form onSubmit={handleSubmit}>
          <RoleToggle value={isAgency ? 'organizer' : 'traveler'} onChange={switchRole} />

          <h1>Create your account</h1>
          <p className="sub">First, tell us how to keep your travel plans connected to you.</p>

          {isAgency && (
            <div className="field">
              <label htmlFor="signup-agency">Agency name</label>
              <input id="signup-agency" name="organization" type="text" autoComplete="organization" required value={agency_name} onChange={(e) => setAgencyName(e.target.value)} placeholder="Enter your agency name" />
            </div>
          )}
          <div className="field">
            <label htmlFor="signup-name">{isAgency ? 'Your name' : 'Username'}</label>
            {/* not the login: browsers must not put the email here */}
            <input
              id="signup-name"
              name={isAgency ? 'name' : 'nickname'}
              type="text"
              autoComplete={isAgency ? 'name' : 'nickname'}
              autoCapitalize={isAgency ? 'words' : 'none'}
              spellCheck={false}
              required value={name} onChange={(e) => setName(e.target.value)} placeholder={isAgency ? 'Enter your name' : 'Enter your username'} />
          </div>
          {isAgency && (
            <div className="field">
              <label htmlFor="signup-city">City</label>
              <input id="signup-city" name="city" type="text" autoComplete="address-level2" required value={city} onChange={(e) => setCity(e.target.value)} placeholder="Enter your city" />
            </div>
          )}
          <div className="field">
            <label htmlFor="signup-email">{isAgency ? 'Work email' : 'Email'}</label>
            {/* the email is the login, so password managers save it as the username */}
            <input id="signup-email" name="email" type="email" autoComplete="username" inputMode="email" autoCapitalize="none" spellCheck={false} required value={email} onChange={(e) => setEmail(e.target.value)} placeholder={isAgency ? 'Enter your work email' : 'Enter your email'} />
          </div>
          <div className="field">
            <label htmlFor="signup-phone">Phone number</label>
            <input
              id="signup-phone"
              name="tel"
              type="tel"
              autoComplete="tel"
              inputMode="tel"
              required
              maxLength={20}
              value={phone_number}
              onChange={(e) => setPhoneNumber(e.target.value.replace(/[^0-9+\s\-.()]/g, ''))}
              placeholder="Enter your phone number"
            />
          </div>
          <div className="field">
            <label htmlFor="signup-password">Password</label>
            <input
              id="signup-password"
              name="new-password"
              type="password"
              autoComplete="new-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onFocus={() => setPasswordFocused(true)}
              placeholder="Enter a password"
            />
            {(passwordFocused || password.length > 0) && (
              <ul className="password-requirements">
                {passwordChecks.map((rule) => (
                  <li key={rule.key} className={rule.met ? 'met' : ''}>
                    <span className="req-dot">
                      <svg viewBox="0 0 16 16" width="10" height="10">
                        <path d="M3 8l3 3 7-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </span>
                    {rule.label}
                  </li>
                ))}
              </ul>
            )}
          </div>

          {(formError || error) && <p className="error-text" role="alert">{formError || error}</p>}

          <button className="btn-primary" type="submit" disabled={loading}>
            {loading ? 'Creating…' : 'Create account'}
          </button>

          <p className="foot-note">
            Do you already have an account? <Link className="link" to="/login">Log in</Link>
          </p>
        </form>
      </AuthLayout>
    </PageShell>
  )
}