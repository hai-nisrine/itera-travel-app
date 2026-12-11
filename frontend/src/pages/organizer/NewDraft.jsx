import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import OrganizerLayout from '../../components/OrganizerLayout.jsx'
import SuggestionChips from '../../components/SuggestionChips.jsx'
import DraftSteps from '../../components/DraftSteps.jsx'
import Toast from '../../components/Toast.jsx'
import { SparkleIcon, SendIcon } from '../../components/Icons.jsx'
import { useAuth } from '../../context/AuthContext.jsx'
import { getDrafts, createDraft } from '../../api/organizer.js'

const MAX = 2000 // same limit as the backend and the database
const WARN_AT = 1800 // only show the counter when getting close

export default function NewDraft() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const firstName = user?.name?.split(' ')[0] || 'there'

  const [drafts, setDrafts] = useState([])
const [prompt, setPrompt] = useState(
  () => sessionStorage.getItem('landingPrompt') || ''
)  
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
    sessionStorage.removeItem('landingPrompt')
    // the draft is saved and Itera has answered: continue in the draft chat
    navigate(`/organizer/drafts/${res.data.draft.id}`, {
      state: { justCreated: true, aiError: res.data.aiError },
    })
  }

  // Enter sends, Shift+Enter adds a new line (like any chat app)
  function handleKeyDown(e) {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault()
      handleSubmit()
    }
  }

  function pickSuggestion(text) {
    setPrompt(text)
    const box = boxRef.current
    if (box) {
      box.focus()
      box.setSelectionRange(text.length, text.length) // cursor at the end, ready to keep typing
    }
  }

  return (
    <OrganizerLayout drafts={drafts}>
      <section className="draft-thread" aria-labelledby="draft-heading">
        <div className="draft-intro">
            <span className="itera-avatar" aria-hidden="true">
                <SparkleIcon size={24} />
          </span>
          <div className="draft-intro-body">
            <h1 id="draft-heading">Hi {firstName}, what trip are we drafting?</h1>
            <p className="draft-lead">
              Tell me about the trip in a few sentences. I'll turn it into a listing and only ask about what's
              missing.
            </p>
            <DraftSteps />
          </div>
        </div>
      </section>

      <div className="draft-dock">
        <SuggestionChips onPick={pickSuggestion} />

        <form onSubmit={handleSubmit} className="composer">
          <label htmlFor="trip-prompt" className="visually-hidden">
            Trip prompt
          </label>
          <textarea
            id="trip-prompt"
            ref={boxRef}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Describe your trip…"
            rows={2}
            aria-describedby="prompt-help"
            aria-invalid={tooLong}
          />
          <button type="submit" className="send-btn" disabled={!canSubmit} aria-label="Draft trip" title="Draft trip">
            {saving ? <span className="spinner" aria-hidden="true" /> : <SendIcon size={18} />}
          </button>
        </form>

        {error && (
          <p className="error-text composer-error" role="alert">
            {error}
          </p>
        )}

        <p id="prompt-help" className={'composer-note' + (tooLong ? ' over' : '')} aria-live="polite">
          {saving
            ? 'Itera is drafting your listing…'
            : trimmed.length >= WARN_AT
              ? `${trimmed.length} / ${MAX} characters${tooLong ? ' (too long)' : ''}`
              : 'Drafts stay private until you publish them.'}
          <span className="visually-hidden"> Press Enter to draft, Shift plus Enter for a new line.</span>
        </p>
      </div>

      <Toast message={toast} onDone={clearToast} />
    </OrganizerLayout>
  )
}