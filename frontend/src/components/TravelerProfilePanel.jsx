import { useEffect, useRef, useState } from 'react'
import { request } from '../api/client.js'
import DeleteAccountSection from './DeleteAccountSection.jsx'
import './TravelerProfilePanel.css'

const needs = {
  wheelchair_mobility_accessible: 'Wheelchair or mobility access',
  visual_assistance: 'Visual assistance',
  deaf_sign_support: 'Deaf or sign-language support',
  sensory_friendly: 'Sensory-friendly',
  trained_personal_assistant: 'Trained personal assistant',
  service_animal_support: 'Service animal support',
  medical_equipment_storage: 'Medical equipment storage',
}

const fields = [
  { key: 'display_name', label: 'Display name', max: 100 },
  { key: 'username', label: 'Username', max: 100, required: true },
  { key: 'email', label: 'Email', type: 'email', max: 255, required: true },
  { key: 'phone_number', label: 'Phone', type: 'tel', max: 30 },
]

export default function TravelerProfilePanel({ profile, onSaved }) {
  const [draft, setDraft] = useState(null)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [invalidField, setInvalidField] = useState('')
const formRef = useRef(null)
const editButtonRef = useRef(null)
const wasEditing = useRef(false)
const editing = Boolean(draft)

useEffect(() => {
  if (editing) {
    formRef.current?.elements.namedItem('display_name')?.focus()
  } else if (wasEditing.current) {
    editButtonRef.current?.focus()
  }
  wasEditing.current = editing
}, [editing])

useEffect(() => {
  if (invalidField && error) {
    formRef.current?.elements.namedItem(invalidField)?.focus()
  }
}, [invalidField, error])

  function edit() {
    setInvalidField('')
    setError('')
    setMessage('')
    setDraft({ ...profile, needs: { ...profile.needs } })
  }

  function changeField(key, value) {
  if (key === invalidField) {
    setInvalidField('')
    setError('')
  }
  setDraft(current => ({ ...current, [key]: value }))
}

  function changeNeed(key, checked) {
    setDraft(current => ({
      ...current,
      needs: { ...current.needs, [key]: checked },
    }))
  }

    async function save(event) {
    event.preventDefault()
    if (saving) return

    setInvalidField('')
    setSaving(true)
    setError('')

    const result = await request('/api/users/me/profile', {
      method: 'PUT',
      body: draft,
    })

    setSaving(false)
    if (!result.ok) {
  const message = result.error || 'Could not save your preferences. Please try again.'

  if (result.status === 409) {
    const mentionsUsername = /\buser\s*name\b/i.test(message)
    const mentionsEmail = /\be-?mail\b/i.test(message)

    if (mentionsUsername !== mentionsEmail) {
      setInvalidField(mentionsUsername ? 'username' : 'email')
    }
  }

  setError(message)
  return
}

    onSaved(result.data.profile)
    setDraft(null)
    setMessage('Preferences saved.')
  }

  const selectedNeeds = Object.entries(needs)
    .filter(([key]) => profile.needs[key])

  return (
    <section className="traveler-profile" aria-labelledby="my-profile-heading">
      <h2 id="my-profile-heading">My profile</h2>
      <div className="traveler-profile-card">
        {draft ? (
          <form ref={formRef} onSubmit={save}>
            <fieldset disabled={saving} className="profile-edit-fields">
              <legend className="profile-sr-only">Edit profile</legend>

              {fields.map(({ key, label, type, max, required }) => (
                <label key={key} className="profile-field">
                  {label}
                  <input
                    name={key}
                    aria-invalid={invalidField === key || undefined}
aria-describedby={invalidField === key ? 'profile-save-error' : undefined}
                    type={type || 'text'}
                    value={draft[key] ?? ''}
                    maxLength={max}
                    required={required}
                    onChange={event => changeField(key, event.target.value)}
                  />
                </label>
              ))}

              <fieldset className="profile-needs">
                <legend>Accessibility needs</legend>
                {Object.entries(needs).map(([key, label]) => (
                  <label key={key}>
                    <input
                      type="checkbox"
                      checked={draft.needs[key]}
                      onChange={event => changeNeed(key, event.target.checked)}
                    />
                    {label}
                  </label>
                ))}
              </fieldset>

              <label className="profile-field">
                Anything else we should know
                <textarea
                  rows={3}
                  maxLength={2000}
                  value={draft.additional_info ?? ''}
                  onChange={event => changeField('additional_info', event.target.value)}
                />
              </label>

              {error && (
                <p id="profile-save-error" role={invalidField ? undefined : 'alert'}>
                  {error}
                </p>
)}

              <div className="profile-actions">
                <button type="button" onClick={() => setDraft(null)}>Cancel</button>
                <button type="submit">{saving ? 'Saving…' : 'Save preferences'}</button>
              </div>
            </fieldset>
          </form>
        ) : (
          <>
            <dl>
              {fields.map(({ key, label }) => (
                <div key={key}>
                  <dt>{label}</dt>
                  <dd>{profile[key] || 'Not set'}</dd>
                </div>
              ))}
              <div>
                <dt>Accessibility needs</dt>
                <dd>
                  {selectedNeeds.length
                    ? selectedNeeds.map(([key, label]) => (
                        <span className="profile-chip" key={key}>{label}</span>
                      ))
                    : 'None selected'}
                </dd>
              </div>
              <div>
                <dt>Anything else we should know</dt>
                <dd>{profile.additional_info || 'Not set'}</dd>
              </div>
            </dl>
            <div className="profile-actions profile-view-actions">
              <button ref={editButtonRef} type="button" onClick={edit}>
                Edit profile
              </button>
              <DeleteAccountSection />
            </div>
          </>
        )}
        <div role="status">{message}</div>
      </div>
    </section>
  )
}
