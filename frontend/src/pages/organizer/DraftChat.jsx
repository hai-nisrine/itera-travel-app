import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate, useParams, Link } from 'react-router-dom'
import OrganizerLayout from '../../components/OrganizerLayout.jsx'
import ListingPreview from '../../components/ListingPreview.jsx'
import Toast from '../../components/Toast.jsx'
import { SparkleIcon, SendIcon } from '../../components/Icons.jsx'
import {
  getDrafts, getDraftChat, sendMessage, retryMessage, updateDraft, publishDraft,
} from '../../api/organizer.js'
import './DraftChat.css'

const MAX = 2000 // same limit as the backend

// How each missing field is named in the "Welcome back" line
const MISSING_WORDS = {
  destination: 'the destination',
  departure_city: 'the departure city',
  start_date: 'the exact start date',
  duration_days: 'the number of days',
  price_mad: 'the price per person',
  group_size: 'the group size',
  itinerary: 'the plan for each day',
  accessibility: 'which accessibility needs the trip supports',
}

function listWords(items) {
  if (items.length <= 1) return items.join('')
  return `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`
}

function welcomeText(missing, problems) {
  if (missing.length) {
    return `Welcome back. This draft still needs ${listWords(missing.map((m) => MISSING_WORDS[m] ?? m))}. ` +
      'Answer here, or click a field on the right to fill it in yourself.'
  }
  if (problems.length) return `Welcome back. One thing to fix before publishing: ${problems[0].problem}`
  return 'Welcome back. Nothing is missing, so check the preview and press Publish when you\'re ready.'
}

const STATUS_LABEL = { needs_info: 'Draft', ready: 'Ready to publish', published: 'Published' }

// Itera's replies come as short blocks separated by a blank line.
// Lines starting with "1. " become a numbered list, lines starting with "• " a bullet list.
function MessageText({ text }) {
  return String(text).split(/\n\s*\n/).map((block, i) => {
    const lines = block.split('\n').filter((l) => l.trim())
    if (lines.length && lines.every((l) => /^\d+\.\s/.test(l))) {
      return <ol key={i}>{lines.map((l, j) => <li key={j}>{l.replace(/^\d+\.\s/, '')}</li>)}</ol>
    }
    if (lines.length && lines.every((l) => /^[•-]\s/.test(l))) {
      return <ul key={i}>{lines.map((l, j) => <li key={j}>{l.replace(/^[•-]\s/, '')}</li>)}</ul>
    }
    return <p key={i} className={block.trim().endsWith(':') ? 'lead' : undefined}>{block}</p>
  })
}

function Message({ m }) {
  if (m.author === 'organizer') {
    return (
      <li className={'msg mine' + (m.pending ? ' pending' : '')}>
        <span className="visually-hidden">You: </span>
        <div className="msg-bubble"><p>{m.text}</p></div>
      </li>
    )
  }
  return (
    <li className="msg itera">
      <span className="itera-badge" aria-hidden="true"><SparkleIcon size={14} /></span>
      <span className="visually-hidden">Itera: </span>
      <div className="msg-bubble"><MessageText text={m.text} /></div>
    </li>
  )
}

export default function DraftChat() {
  const { id } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const [drafts, setDrafts] = useState([])
  const [chat, setChat] = useState(null) // { draft, messages, listing, missing, problems, photo }
  const [loadError, setLoadError] = useState('')
  const [welcome, setWelcome] = useState('')
  const [text, setText] = useState('')
  const [writing, setWriting] = useState(false)
  const [aiError, setAiError] = useState('')
  const [sendError, setSendError] = useState('')
  const [busy, setBusy] = useState(false)
  const [toast, setToast] = useState('')
  const listRef = useRef(null)
  const boxRef = useRef(null)

  const clearToast = useCallback(() => setToast(''), [])

  // load the chat (again when another chat is opened from the sidebar)
  useEffect(() => {
    let stale = false
    setChat(null)
    setLoadError('')
    setAiError(location.state?.aiError ?? '')
    setSendError('')
    Promise.all([getDraftChat(id), getDrafts()]).then(([res, list]) => {
      if (stale) return
      if (list.ok) setDrafts(list.data.drafts)
      if (!res.ok) {
        setLoadError(res.status === 404 ? 'This draft doesn\'t exist, or it isn\'t yours.' : res.error)
        return
      }
      setChat(res.data)
      // reopening a draft (not the first visit right after creating it) says what's still missing
      const reopened = !location.state?.justCreated && res.data.messages.length > 0 && res.data.draft.status !== 'published'
      setWelcome(reopened ? welcomeText(res.data.missing, res.data.problems) : '')
      // forget "just created", so a reload counts as reopening the draft
      if (location.state) navigate(location.pathname, { replace: true, state: null })
    })
    return () => {
      stale = true
    }
    // location.state only matters on the first load of this chat
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  // keep the newest message in view
  useEffect(() => {
    const list = listRef.current
    if (list) list.scrollTop = list.scrollHeight
  }, [chat?.messages.length, writing, aiError])

  // the sidebar shows the newest title
  function applyResult(data) {
    setChat((c) => ({ ...c, ...data, messages: c.messages }))
    setDrafts((list) => list.map((d) => (d.id === data.draft.id ? { ...d, title: data.draft.title, status: data.draft.status } : d)))
  }

  async function send(e) {
    e?.preventDefault()
    const clean = text.trim()
    if (!clean || clean.length > MAX || writing) return

    const pending = { id: `pending-${Date.now()}`, author: 'organizer', text: clean, pending: true }
    setChat((c) => ({ ...c, messages: [...c.messages, pending] }))
    setText('')
    setWriting(true)
    setAiError('')
    setSendError('')

    const res = await sendMessage(id, clean)
    setWriting(false)

    if (res.ok) {
      setChat((c) => ({
        ...c,
        messages: [...c.messages.filter((m) => m !== pending), res.data.message, res.data.reply],
      }))
      applyResult(res.data)
      return
    }

    // the AI failed but the message was saved: keep it and offer "Try again"
    if (res.status === 502 || res.status === 504) {
      setChat((c) => ({ ...c, messages: c.messages.map((m) => (m === pending ? { ...pending, pending: false } : m)) }))
      setAiError(res.error)
      return
    }

    // not saved (too fast, too long...): put the text back so nothing is lost
    setChat((c) => ({ ...c, messages: c.messages.filter((m) => m !== pending) }))
    setText(clean)
    setSendError(res.error)
    boxRef.current?.focus()
  }

  async function retry() {
    setWriting(true)
    setAiError('')
    const res = await retryMessage(id)
    setWriting(false)
    if (res.ok) {
      setChat((c) => ({ ...c, messages: [...c.messages, res.data.reply] }))
      applyResult(res.data)
    } else {
      setAiError(res.error)
    }
  }

  function handleKeyDown(e) {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault()
      send()
    }
  }

  async function saveFields(fields) {
    const res = await updateDraft(id, fields)
    if (res.ok) applyResult(res.data)
    return res
  }

  async function saveDraft() {
    setBusy(true)
    const res = await updateDraft(id, { title: chat.listing.title ?? '' })
    setBusy(false)
    if (res.ok) {
      applyResult(res.data)
      setToast('Draft saved')
    } else {
      setToast(res.error)
    }
  }

  async function publish() {
    setBusy(true)
    const res = await publishDraft(id)
    setBusy(false)
    if (res.ok) {
      applyResult(res.data)
      setWelcome('')
      setToast('Published. Travelers whose needs it fits can now see it.')
    } else {
      setToast(res.error)
    }
  }

  if (loadError) {
    return (
      <OrganizerLayout drafts={drafts}>
        <section className="chat-missing">
          <h1>Draft not found</h1>
          <p>{loadError}</p>
          <Link className="link" to="/organizer/new">Start a new draft</Link>
        </section>
      </OrganizerLayout>
    )
  }

  if (!chat) {
    return (
      <OrganizerLayout drafts={drafts}>
        <p className="chat-loading" role="status">Loading the draft…</p>
      </OrganizerLayout>
    )
  }

  const published = chat.draft.status === 'published'
  const tooLong = text.trim().length > MAX

  return (
    <OrganizerLayout drafts={drafts} mainClassName="chat-main">
      <section className="chat-col" aria-labelledby="chat-title">
        <header className="chat-head">
          <h1 id="chat-title">{chat.draft.title}</h1>
          <span className={'chat-badge ' + chat.draft.status}>{STATUS_LABEL[chat.draft.status]}</span>
        </header>

        <div className="chat-scroll" ref={listRef}>
          <ol className="chat-list" aria-label="Conversation">
            {chat.messages.map((m) => <Message key={m.id} m={m} />)}

            {welcome && (
              <>
                <li className="chat-divider" aria-hidden="true"><span>Today</span></li>
                <Message m={{ author: 'itera', text: welcome }} />
              </>
            )}
          </ol>

          <div aria-live="polite" className="chat-live">
            {writing && (
              <p className="msg itera writing">
                <span className="itera-badge" aria-hidden="true"><SparkleIcon size={14} /></span>
                <span>Itera is writing…</span>
              </p>
            )}
          </div>

          {aiError && (
            <div className="chat-alert" role="alert">
              <span>{aiError}</span>
              <button type="button" className="lp-small-btn primary" onClick={retry} disabled={writing}>Try again</button>
            </div>
          )}
        </div>

        <div className="chat-dock">
          {published ? (
            <p className="chat-locked">
              This trip is published, so the chat is closed. Published trips are read-only.
            </p>
          ) : (
            <>
              <form onSubmit={send} className="composer chat-composer">
                <label htmlFor="chat-reply" className="visually-hidden">Reply to Itera</label>
                <textarea
                  id="chat-reply"
                  ref={boxRef}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="Reply to Itera…"
                  rows={1}
                  aria-invalid={tooLong}
                  aria-describedby="chat-help"
                />
                <button
                  type="submit"
                  className="send-btn"
                  disabled={!text.trim() || tooLong || writing}
                  aria-label="Send"
                  title="Send"
                >
                  {writing ? <span className="spinner" aria-hidden="true" /> : <SendIcon size={18} />}
                </button>
              </form>
              {sendError && <p className="error-text composer-error" role="alert">{sendError}</p>}
              <p id="chat-help" className={'composer-note' + (tooLong ? ' over' : '')}>
                {tooLong ? `${text.trim().length} / ${MAX} characters (too long)` : 'Enter sends, Shift + Enter adds a new line.'}
              </p>
            </>
          )}
        </div>
      </section>

      <ListingPreview
        listing={chat.listing}
        missing={chat.missing}
        problems={chat.problems}
        photo={chat.photo}
        status={chat.draft.status}
        onSave={saveFields}
        onSaveDraft={saveDraft}
        onPublish={publish}
        busy={busy || writing}
      />

      <Toast message={toast} onDone={clearToast} duration={4000} />
    </OrganizerLayout>
  )
}
