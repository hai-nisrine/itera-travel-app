import { useState } from 'react'
import { updateAgency } from '../api/organizer.js'

const FIELDS = [
  { key: 'agencyName', api: 'agency_name', label: 'Agency name', type: 'text', max: 150, autoComplete: 'organization' },
  { key: 'contactName', api: 'contact_name', label: 'Contact name', type: 'text', max: 100, autoComplete: 'name' },
  { key: 'email', api: 'email', label: 'Email', type: 'email', max: 255, autoComplete: 'email' },
  { key: 'city', api: 'city', label: 'City', type: 'text', max: 100, autoComplete: 'address-level2' },
  { key: 'phone', api: 'phone', label: 'Phone', type: 'tel', max: 30, autoComplete: 'tel' },
]

// Agency profile: plain text, then a form after "Edit profile"
export default function AgencyProfile({ agency, onSaved }) {
  const [editing, setEditing] = useState(false)
  const [form, setForm] = useState(agency)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  function startEditing() {
    setForm(agency)
    setError('')
    setEditing(true)
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setSaving(true)
    setError('')
    const body = Object.fromEntries(FIELDS.map((f) => [f.api, form[f.key]]))
    const res = await updateAgency(body)
    setSaving(false)
    if (!res.ok) {
      setError(res.error || "Your changes weren't saved. Try again.")
      return
    }
    setEditing(false)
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
        <button type="button" className="od-btn" onClick={startEditing}>
          Edit profile
        </button>
      </>
    )
  }

  return (
    <form className="od-form" onSubmit={handleSubmit} noValidate>
      {FIELDS.map((f) => (
        <div key={f.key} className="od-field">
          <label htmlFor={`agency-${f.key}`}>{f.label}</label>
          <input
            id={`agency-${f.key}`}
            type={f.type}
            value={form[f.key] ?? ''}
            maxLength={f.max}
            autoComplete={f.autoComplete}
            required
            onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
          />
        </div>
      ))}

      {error && <p className="od-error" role="alert">{error}</p>}

      <div className="od-form-actions">
        <button type="button" className="od-btn" onClick={() => setEditing(false)} disabled={saving}>
          Cancel
        </button>
        <button type="submit" className="od-btn primary" disabled={saving}>
          {saving ? 'Saving…' : 'Save changes'}
        </button>
      </div>
    </form>
  )
}