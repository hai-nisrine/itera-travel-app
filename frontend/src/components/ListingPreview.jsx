import { useEffect, useRef, useState } from 'react'

export const ACCESSIBILITY = [
  ['wheelchair_mobility_accessible', 'Wheelchair & mobility access'],
  ['visual_assistance', 'Visual assistance'],
  ['deaf_sign_support', 'Deaf / sign language support'],
  ['sensory_friendly', 'Sensory-friendly'],
  ['trained_personal_assistant', 'Trained personal assistant'],
  ['service_animal_support', 'Service animal support'],
  ['medical_equipment_storage', 'Medical equipment storage'],
]

const ACTIVITIES = [
  'adventure', 'beach', 'city', 'culture', 'desert', 'food', 'hiking',
  'history', 'museums', 'nature', 'photography', 'relaxation', 'shopping', 'stargazing',
]

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1)

// How each field looks when it has a value
const SHOW = {
  title: (v) => v,
  description: (v) => v,
  departure_city: (v) => v,
  destination: (v) => v,
  start_date: (v) => v.split('-').reverse().join(' / '),
  duration_days: (v) => `${v} day${v === 1 ? '' : 's'}`,
  group_size: (v) => `${v} traveler${v === 1 ? '' : 's'}`,
  price_mad: (v) => `${Number(v).toLocaleString('en-US')} MAD`,
}

const FIELDS = [
  { key: 'title', label: 'Title', wide: true, input: 'text', max: 150 },
  { key: 'description', label: 'Description', wide: true, input: 'textarea', max: 2000 },
  { key: 'departure_city', label: 'Departure city', input: 'text', max: 100 },
  { key: 'destination', label: 'Destination', input: 'text', max: 100 },
  { key: 'start_date', label: 'Start date', input: 'date' },
  { key: 'duration_days', label: 'Duration (days)', short: 'Duration', input: 'number', min: 1, max: 60 },
  { key: 'group_size', label: 'Group size', input: 'number', min: 1, max: 200 },
  { key: 'price_mad', label: 'Price / person (MAD)', short: 'Price / person', input: 'number', min: 1, max: 1000000 },
]

// One field: shows the value, and turns into an input when clicked. Enter saves, Esc cancels.
function TextField({ field, value, missing, locked, onSave }) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const inputRef = useRef(null)
  const buttonRef = useRef(null)
  const hintId = `${field.key}-hint`

  useEffect(() => {
    if (editing) inputRef.current?.focus()
  }, [editing])

  function start() {
    setDraft(value == null ? '' : String(value))
    setError('')
    setEditing(true)
  }

  function cancel() {
    setEditing(false)
    setError('')
    requestAnimationFrame(() => buttonRef.current?.focus())
  }

  async function save() {
    const clean = draft.trim()
    if (clean === (value == null ? '' : String(value))) return cancel()
    setSaving(true)
    const res = await onSave({ [field.key]: field.input === 'number' && clean !== '' ? Number(clean) : clean })
    setSaving(false)
    if (res.ok) cancel()
    else setError(res.error)
  }

  const label = field.short ?? field.label
  const shown = value == null || value === '' ? null : SHOW[field.key](value)

  if (editing) {
    return (
      <div className={'lp-field editing' + (field.wide ? ' wide' : '')}>
        <label htmlFor={`lp-${field.key}`} className="lp-label">{field.label}</label>
        {field.input === 'textarea' ? (
          <textarea
            ref={inputRef}
            id={`lp-${field.key}`}
            value={draft}
            maxLength={field.max}
            rows={4}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); save() }
              if (e.key === 'Escape') { e.preventDefault(); cancel() }
            }}
            onBlur={() => !saving && !error && cancel()}
            aria-describedby={hintId}
            aria-invalid={Boolean(error)}
            disabled={saving}
          />
        ) : (
        <input
          ref={inputRef}
          id={`lp-${field.key}`}
          type={field.input}
          value={draft}
          min={field.min}
          max={field.max}
          maxLength={field.input === 'text' ? field.max : undefined}
          step={field.key === 'price_mad' ? 'any' : 1}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') { e.preventDefault(); save() }
            if (e.key === 'Escape') { e.preventDefault(); cancel() }
          }}
          onBlur={() => !saving && !error && cancel()}
          aria-describedby={hintId}
          aria-invalid={Boolean(error)}
          disabled={saving}
        />
        )}
        <span id={hintId} className={'lp-hint' + (error ? ' error' : '')} role={error ? 'alert' : undefined}>
          {error || (saving ? 'Saving…' : 'Enter to save · Esc to cancel')}
        </span>
      </div>
    )
  }

  return (
    <button
      ref={buttonRef}
      type="button"
      className={'lp-field' + (field.wide ? ' wide' : '') + (missing ? ' missing' : '')}
      onClick={start}
      disabled={locked}
      aria-label={`${field.label}: ${shown ?? (missing ? 'missing' : 'empty')}${locked ? '' : '. Edit'}`}
    >
      <span className="lp-label">{label}</span>
      <span className={'lp-value' + (shown ? '' : ' empty')}>{shown ?? (missing ? 'Missing' : 'Not set')}</span>
    </button>
  )
}

// Activities and accessibility: a small form inside the panel, saved with one button
function GroupField({ kind, listing, missing, locked, onSave }) {
  const [editing, setEditing] = useState(false)
  const [activities, setActivities] = useState([])
  const [access, setAccess] = useState({})
  const [notes, setNotes] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const firstRef = useRef(null)
  const buttonRef = useRef(null)
  const isAccess = kind === 'accessibility'

  useEffect(() => {
    if (editing) firstRef.current?.focus()
  }, [editing])

  function start() {
    setActivities(listing.activities ?? [])
    setAccess({ ...listing.accessibility })
    setNotes(listing.accessibility_notes ?? '')
    setError('')
    setEditing(true)
  }

  function cancel() {
    setEditing(false)
    requestAnimationFrame(() => buttonRef.current?.focus())
  }

  async function save(e) {
    e.preventDefault()
    setSaving(true)
    const res = await onSave(isAccess ? { accessibility: access, accessibility_notes: notes } : { activities })
    setSaving(false)
    if (res.ok) cancel()
    else setError(res.error)
  }

  const supported = ACCESSIBILITY.filter(([key]) => listing.accessibility?.[key] === 'yes').map(([, label]) => label)
  const shown = isAccess
    ? supported.join(' · ')
    : (listing.activities ?? []).map(cap).join(', ')

  if (editing) {
    return (
      <form className="lp-field wide editing lp-group" onSubmit={save} onKeyDown={(e) => e.key === 'Escape' && cancel()}>
        <fieldset>
          <legend className="lp-label">{isAccess ? 'Accessibility the trip supports' : 'Activities'}</legend>
          {isAccess ? (
            <>
              {ACCESSIBILITY.map(([key, label], i) => (
                <div key={key} className="lp-access-row">
                  <label htmlFor={`lp-acc-${key}`}>{label}</label>
                  <select
                    id={`lp-acc-${key}`}
                    ref={i === 0 ? firstRef : undefined}
                    value={access[key] ?? 'unknown'}
                    onChange={(e) => setAccess((a) => ({ ...a, [key]: e.target.value }))}
                  >
                    <option value="yes">Supported</option>
                    <option value="no">Not supported</option>
                    <option value="unknown">Not confirmed</option>
                  </select>
                </div>
              ))}
              <label htmlFor="lp-acc-notes" className="lp-notes-label">Details for travelers (optional)</label>
              <textarea
                id="lp-acc-notes"
                value={notes}
                maxLength={1000}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Ramp at the riad entrance, camp bathrooms not step-free"
              />
              <p className="lp-help">Anything not confirmed counts as not supported when matching travelers.</p>
            </>
          ) : (
            <div className="lp-checks">
              {ACTIVITIES.map((a, i) => (
                <label key={a} className="lp-check">
                  <input
                    ref={i === 0 ? firstRef : undefined}
                    type="checkbox"
                    checked={activities.includes(a)}
                    onChange={() => setActivities((list) => (list.includes(a) ? list.filter((x) => x !== a) : [...list, a]))}
                  />
                  {cap(a)}
                </label>
              ))}
            </div>
          )}
        </fieldset>
        {error && <p className="lp-hint error" role="alert">{error}</p>}
        <div className="lp-group-actions">
          <button type="button" className="lp-small-btn" onClick={cancel}>Cancel</button>
          <button type="submit" className="lp-small-btn primary" disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>
        </div>
      </form>
    )
  }

  return (
    <button
      ref={buttonRef}
      type="button"
      className={'lp-field wide' + (missing ? ' missing' : '')}
      onClick={start}
      disabled={locked}
    >
      <span className="lp-label">{isAccess ? 'Accessibility' : 'Activities'}</span>
      <span className={'lp-value' + (shown ? '' : ' empty')}>
        {shown || (missing ? 'Missing' : 'None yet')}
        {isAccess && listing.accessibility_notes && <span className="lp-notes"> · {listing.accessibility_notes}</span>}
      </span>
    </button>
  )
}

export default function ListingPreview({ listing, missing, problems, photo, status, onSave, onSaveDraft, onPublish, busy }) {
  const locked = status === 'published'
  const count = missing.length
  const canPublish = !locked && count === 0 && problems.length === 0 && !busy

  return (
    <aside className="listing-preview" aria-labelledby="lp-heading">
      <div className="lp-head">
        <h2 id="lp-heading">Listing preview</h2>
        {locked ? (
          <span className="lp-status published">Published</span>
        ) : count > 0 ? (
          <span className="lp-status missing">{count} field{count === 1 ? '' : 's'} missing</span>
        ) : problems.length ? (
          <span className="lp-status missing">1 thing to fix</span>
        ) : (
          <span className="lp-status ready">Ready to publish</span>
        )}
      </div>

      <div className="lp-scroll">
        <div className="lp-photo">
          {photo ? <img src={photo} alt={listing.destination ? `${listing.destination}` : ''} /> : <span>No photo until the destination is set</span>}
        </div>

        <div className="lp-grid">
          {FIELDS.map((f) => (
            <TextField
              key={f.key}
              field={f}
              value={listing[f.key]}
              missing={missing.includes(f.key)}
              locked={locked}
              onSave={onSave}
            />
          ))}
          <GroupField kind="activities" listing={listing} missing={false} locked={locked} onSave={onSave} />
          <GroupField kind="accessibility" listing={listing} missing={missing.includes('accessibility')} locked={locked} onSave={onSave} />
          <div className={'lp-field wide lp-static' + (missing.includes('itinerary') ? ' missing' : '')}>
            <span className="lp-label">Itinerary</span>
            {listing.itinerary?.length ? (
              <ol className="lp-itinerary">
                {listing.itinerary.map((d) => (
                  <li key={d.day}><strong>Day {d.day}</strong> {d.plan}</li>
                ))}
              </ol>
            ) : (
              <span className="lp-value empty">Missing</span>
            )}
            {!locked && missing.includes('itinerary') && (
              <span className="lp-hint">Every day needs a plan. Describe the days in the chat (Day 1: …, Day 2: …).</span>
            )}
          </div>
        </div>

        {!locked && problems.length > 0 && (
          <ul className="lp-problems">
            {problems.map((p) => (
              <li key={p.field + p.problem}>
                {p.problem} {p.suggested_change}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="lp-actions">
        {locked ? (
          <p className="lp-locked">This trip is live. Published trips are read-only.</p>
        ) : (
          <>
            <button type="button" className="lp-save" onClick={onSaveDraft} disabled={busy}>
              Save draft
            </button>
            <button
              type="button"
              className="lp-publish"
              onClick={onPublish}
              disabled={!canPublish}
              aria-describedby={canPublish ? undefined : 'lp-publish-why'}
            >
              Publish
            </button>
            {!canPublish && (
              <span id="lp-publish-why" className="visually-hidden">
                Publish is available once nothing is missing.
              </span>
            )}
          </>
        )}
      </div>
    </aside>
  )
}
