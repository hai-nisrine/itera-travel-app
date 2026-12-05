import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import OrganizerLayout from '../../components/OrganizerLayout.jsx'
import { PenIcon, SearchIcon } from '../../components/Icons.jsx'
import usePageHeading from '../../hooks/usePageHeading.js'
import { getDrafts } from '../../api/organizer.js'
import './MyDrafts.css'

const TABS = [
  { key: 'all', label: 'All' },
  { key: 'needs_info', label: 'Needs info' },
  { key: 'ready', label: 'Ready to publish' },
  { key: 'published', label: 'Published' },
]

// what each status looks like on a row, and what its button says
const STATUS = {
  needs_info: { badge: 'Needs info', className: 'needs', action: 'Continue editing' },
  ready: { badge: 'Ready to publish', className: 'ready', action: 'Review and publish' },
  published: { badge: 'Published', className: 'published', action: 'View draft' },
}

const plural = (n, word) => `${n} ${n === 1 ? word : word + 's'}`

// last edited first
const byUpdated = (a, b) => new Date(b.updated_at) - new Date(a.updated_at)

function editedAgo(iso) {
  const minutes = Math.round((Date.now() - new Date(iso).getTime()) / 60000)
  if (minutes < 1) return 'Edited just now'
  if (minutes < 60) return `Edited ${minutes} min ago`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `Edited ${hours} h ago`
  const days = Math.round(hours / 24)
  if (days < 7) return `Edited ${plural(days, 'day')} ago`
  return `Edited ${new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}`
}

function DraftRow({ draft }) {
  const status = STATUS[draft.status] ?? STATUS.needs_info
  const missing = draft.missing ?? []
  const place = [draft.destination, draft.duration_days && plural(draft.duration_days, 'day')]
    .filter(Boolean)
    .join(', ')

  return (
    <li className="md-row">
      {/* decorative: the title next to it already names the trip */}
      <div className="md-thumb" aria-hidden="true">
        {draft.photo ? <img src={draft.photo} alt="" /> : <span>{(draft.destination || draft.title)[0]}</span>}
      </div>

      <div className="md-info">
        {/* a heading per draft so screen reader users can jump from draft to draft */}
        <h2>{draft.title}</h2>
        <p>{place || 'Destination not set yet'}</p>
      </div>

      {/* status and missing fields are written out, not shown by color alone */}
      <div className="md-status">
        <span className={`md-badge ${status.className}`}>{status.badge}</span>
        {draft.status === 'needs_info' && missing.length > 0 && (
          <span className="md-missing">Missing: {missing.join(', ')}</span>
        )}
      </div>

      <span className="md-edited">{editedAgo(draft.updated_at)}</span>

      {/* opens the draft chat; a published draft opens read-only */}
      <Link
        to={`/organizer/drafts/${draft.id}`}
        className={`md-open ${draft.status === 'ready' ? 'primary' : ''}`}
      >
        {status.action}
        <span className="visually-hidden">: {draft.title}</span>
      </Link>
    </li>
  )
}

export default function MyDrafts() {
  const headingRef = usePageHeading('My drafts')
  const [tab, setTab] = useState('all')
  const [query, setQuery] = useState('')
  const [drafts, setDrafts] = useState(null)
  const [counts, setCounts] = useState({ all: 0, needs_info: 0, ready: 0, published: 0 })
  const [allDrafts, setAllDrafts] = useState([]) // for the Chats list in the sidebar
  const [error, setError] = useState('')
  const [announcement, setAnnouncement] = useState('')
  const userChanged = useRef(false) // only announce after the organizer searches or switches tab

  useEffect(() => {
    getDrafts().then((res) => res.ok && setAllDrafts(res.data.drafts))
  }, [])

  useEffect(() => {
    let active = true
    setDrafts(null)
    getDrafts(tab === 'all' ? undefined : tab).then((res) => {
      if (!active) return
      if (!res.ok) {
        setError(res.error || "Your drafts couldn't load. Try again.")
        return
      }
      setError('')
      setDrafts([...res.data.drafts].sort(byUpdated))
      setCounts(res.data.counts)
    })
    return () => {
      active = false
    }
  }, [tab])

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!drafts || !q) return drafts
    return drafts.filter((d) => d.title.toLowerCase().includes(q) || d.destination?.toLowerCase().includes(q))
  }, [drafts, query])

  // Say the result count once, after typing pauses, instead of on every key press
  useEffect(() => {
    if (!shown || !userChanged.current) return
    const timer = setTimeout(() => {
      const q = query.trim()
      if (q) {
        const verb = shown.length === 1 ? 'matches' : 'match'
        setAnnouncement(shown.length ? `${plural(shown.length, 'draft')} ${verb} "${q}"` : `No drafts match "${q}"`)
      } else {
        setAnnouncement(`${plural(shown.length, 'draft')} shown`)
      }
    }, 700)
    return () => clearTimeout(timer)
  }, [shown, query])

  function changeTab(key) {
    userChanged.current = true
    setTab(key)
  }

  function changeQuery(value) {
    userChanged.current = true
    setQuery(value)
  }

  return (
    <OrganizerLayout drafts={allDrafts}>
      <div className="md">
        <header className="md-head">
          <div>
            <h1 ref={headingRef} tabIndex={-1}>
              My drafts
            </h1>
            <p>Trips you're still shaping with Itera. Finish the missing details, then publish.</p>
          </div>
          <Link to="/organizer/new" className="md-new">
            <PenIcon /> New draft
          </Link>
        </header>

        <div className="md-tools">
          <div className="md-tabs" role="group" aria-label="Show drafts">
            {TABS.map((t) => (
              <button
                key={t.key}
                type="button"
                aria-pressed={tab === t.key}
                className={tab === t.key ? 'on' : ''}
                onClick={() => changeTab(t.key)}
              >
                {t.label} <span className="md-count">{counts[t.key]}</span>
              </button>
            ))}
          </div>

          <div className="md-search">
            <label htmlFor="draft-search">Search drafts</label>
            <div className="md-search-box">
              <SearchIcon />
              <input
                id="draft-search"
                type="search"
                value={query}
                onChange={(e) => changeQuery(e.target.value)}
                placeholder="Title or destination"
              />
            </div>
          </div>
        </div>

        {/* the one place results are announced, so the list itself stays quiet */}
        <p className="visually-hidden" role="status">
          {announcement}
        </p>

        {error && (
          <p className="md-error" role="alert">
            {error}
          </p>
        )}
        {!error && !shown && <p className="md-muted">Loading your drafts…</p>}

        {shown && counts.all === 0 && (
          <div className="md-empty">
            <h2>Start your first draft</h2>
            <p>Describe a trip in your own words and Itera turns it into a listing.</p>
            <Link to="/organizer/new" className="md-new">
              <PenIcon /> New draft
            </Link>
          </div>
        )}

        {shown && counts.all > 0 && shown.length === 0 && (
          <p className="md-muted">
            {query.trim() ? `No drafts match "${query.trim()}".` : 'No drafts in this list right now.'}
          </p>
        )}

        {shown && shown.length > 0 && (
          <ul className="md-list" aria-label="Drafts">
            {shown.map((d) => (
              <DraftRow key={d.id} draft={d} />
            ))}
          </ul>
        )}
      </div>
    </OrganizerLayout>
  )
}