import { useEffect, useRef, useState } from 'react'
import { updateAgency } from '../api/organizer.js'

const FIELDS = [
  { key: 'agencyName', api: 'agency_name', label: 'Agency name', type: 'text', max: 150, autoComplete: 'organization' },
  { key: 'contactName', api: 'contact_name', label: 'Contact name', type: 'text', max: 100, autoComplete: 'name' },
  { key: 'email', api: 'email', label: 'Email', type: 'email', max: 255, autoComplete: 'email' },
  { key: 'city', api: 'city', label: 'City', type: 'text', max: 100, autoComplete: 'address-level2' },
  { key: 'phone', api: 'phone', label: 'Phone', type: 'tel', max: 30, autoComplete: 'tel' },
]

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

// the first problem in the form, with a message that says how to fix it
function findProblem(form) {
  const empty = FIELDS.find((f) => !String(form[f.key] ?? '').trim())
  if (empty) return { key: empty.key, message: `Enter the ${empty.label.toLowerCase()}.` }
  if (!EMAIL.test(form.email.trim())) {
    return { key: 'email', message: 'Enter an email in the format name@example.com.' }
  }
  return null
}

// Agency profile: plain text, then a form after "Edit profile"
export default function AgencyProfile({ agency, onSaved }) {
  const [editing, setEditing] = useState(false)
  const [form, setForm] = useState(agency)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('') // problems that aren't about one field
  const [fieldError, setFieldError] = useState(null) // { key, message }

  const editButton = useRef(null)
  const inputs = useRef({})
  const returnFocus = useRef(false)

  // Edit: focus the first field. Save or Cancel: focus goes back to "Edit profile".
  useEffect(() => {
    if (editing) {
      inputs.current[FIELDS[0].key]?.focus()
    } else if (returnFocus.current) {
      returnFocus.current = false
      editButton.current?.focus()
    }
  }, [editing])

  function startEditing() {
    setForm(agency)
    setError('')
    setFieldError(null)
    setEditing(true)
  }

  function stopEditing() {
    returnFocus.current = true
    setEditing(false)
  }

  function showFieldError(key, message) {
    setFieldError({ key, message })
    inputs.current[key]?.focus()
  }

  async function handleSubmit(e) {
    e.preventDefault()
    if (saving) return
    setError('')
    setFieldError(null)

    const problem = findProblem(form)
    if (problem) {
      showFieldError(problem.key, problem.message)
      return
    }

    setSaving(true)
    const body = Object.fromEntries(FIELDS.map((f) => [f.api, form[f.key].trim()]))
    const res = await updateAgency(body)
    setSaving(false)

    if (!res.ok) {
      // 409 means the email belongs to another account, so point at the Email field
      if (res.status === 409) showFieldError('email', res.error)
      else setError(res.error || "Your changes weren't saved. Try again.")
      return
    }
    stopEditing()
    onSaved(res.data)
  }

  if (!editing) {
    return (
      <>
        <dl className="od-details">
          {FIELDS.map((f) => (
            <div key={f.key}>
              <dt>{f.label}</dt>
              <dd>{agency[f.key]}</dd>
            </div>
          ))}
        </dl>
        <button type="button" className="od-btn" onClick={startEditing} ref={editButton}>
          Edit profile
        </button>
      </>
    )
  }

  return (
    <form className="od-form" onSubmit={handleSubmit} noValidate aria-label="Edit agency profile">
      {FIELDS.map((f) => {
        const invalid = fieldError?.key === f.key
        const errorId = `agency-${f.key}-error`
        return (
          <div key={f.key} className="od-field">
            <label htmlFor={`agency-${f.key}`}>{f.label}</label>
            <input
              id={`agency-${f.key}`}
              ref={(el) => (inputs.current[f.key] = el)}
              type={f.type}
              value={form[f.key] ?? ''}
              maxLength={f.max}
              autoComplete={f.autoComplete}
              required
              aria-invalid={invalid || undefined}
              aria-describedby={invalid ? errorId : undefined}
              onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
            />
            {invalid && (
              <p id={errorId} className="od-field-error">
                {fieldError.message}
              </p>
            )}
          </div>
        )
      })}

      {error && (
        <p className="od-error" role="alert">
          {error}
        </p>
      )}

      <div className="od-form-actions">
        {/* aria-disabled, not disabled: a disabled button drops keyboard focus */}
        <button type="button" className="od-btn" onClick={() => !saving && stopEditing()} aria-disabled={saving}>
          Cancel
        </button>
        <button type="submit" className="od-btn primary" aria-disabled={saving}>
          {saving ? 'Saving…' : 'Save changes'}
        </button>
      </div>
    </form>
  )
}