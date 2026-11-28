import { useCallback, useEffect, useRef, useState } from 'react'
import OrganizerLayout from '../../components/OrganizerLayout.jsx'
import SuggestionChips from '../../components/SuggestionChips.jsx'
import Toast from '../../components/Toast.jsx'
import { useAuth } from '../../context/AuthContext.jsx'
import { getDrafts, createDraft } from '../../api/organizer.js'

const MAX = 2000 // same limit as the backend and the database

export default function NewDraft() {
  const { user } = useAuth()
  const firstName = user?.name?.split(' ')[0] || 'there'

  const [drafts, setDrafts] = useState([])
  const [prompt, setPrompt] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [toast, setToast] = useState('')
  const boxRef = useRef(null)

  const clearToast = useCallback(() => setToast(''), [])

  useEffect(() => {
    getDrafts().then((res) => {
      if (res.ok) setDrafts(res.data.drafts)
      else setError(res.error)
    })
  }, [])

  const trimmed = prompt.trim()
  const tooLong = trimmed.length > MAX
  const canSubmit = trimmed.length > 0 && !tooLong && !saving

  async function handleSubmit(e) {
    e?.preventDefault()
    if (!canSubmit) return

    setSaving(true)
    setError('')
    const res = await createDraft(trimmed)
    setSaving(false)

    if (!res.ok) {
      setError(res.error)
      return
    }
    setDrafts((list) => [res.data.draft, ...list])
    setPrompt('')
    setToast('Draft saved')
    boxRef.current?.focus()
  }

  // Ctrl+Enter / Cmd+Enter submits
  function handleKeyDown(e) {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) handleSubmit(e)
  }

  function pickSuggestion(text) {
    setPrompt(text)
    boxRef.current?.focus()
  }

  return (
    <OrganizerLayout drafts={drafts}>
      <section className="draft-panel" aria-labelledby="draft-heading">
        <h1 id="draft-heading">What trip should we draft, {firstName}?</h1>

        <form onSubmit={handleSubmit} className="draft-form">
          <label htmlFor="trip-prompt" className="visually-hidden">
            Trip prompt
          </label>
          <textarea
            id="trip-prompt"
            ref={boxRef}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Describe the trip: where, when, how long, price, and the accessibility it supports…"
            rows={5}
            aria-describedby="prompt-help"
            aria-invalid={tooLong}
          />

          <div className="draft-actions">
            <p id="prompt-help" className={'prompt-count' + (tooLong ? ' over' : '')}>
              {trimmed.length} / {MAX}
              {tooLong && ' (too long)'}
              <span className="visually-hidden"> characters. Press Control or Command plus Enter to submit.</span>
            </p>
            <button type="submit" className="btn-primary draft-btn" disabled={!canSubmit}>
              {saving ? 'Saving…' : 'Draft trip'}
            </button>
          </div>

          {error && (
            <p className="error-text" role="alert">
              {error}
            </p>
          )}
        </form>

        <SuggestionChips onPick={pickSuggestion} />
      </section>

      <Toast message={toast} onDone={clearToast} />
    </OrganizerLayout>
  )
}