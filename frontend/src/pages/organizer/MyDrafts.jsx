import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import OrganizerLayout from '../../components/OrganizerLayout.jsx'
import { PenIcon, SearchIcon } from '../../components/Icons.jsx'
import { getDrafts } from '../../api/organizer.js'
import './MyDrafts.css'

const TABS = [
  { key: 'all', label: 'All' },
  { key: 'needs_info', label: 'Needs info' },
  { key: 'ready', label: 'Ready to publish' },
]

// cities that already have a photo in public/trips
const PHOTOS = {
  agadir: 'agadir-beach', casablanca: 'casablanca', chefchaouen: 'chefchaouen', essaouira: 'essaouira-riad',
  fes: 'fes', ifrane: 'ifrane', marrakech: 'marrakech', merzouga: 'merzouga', ouarzazate: 'ouarzazate',
  rabat: 'rabat', tangier: 'tangier', toubkal: 'toubkal',
}
const photoFor = (city) => (city && PHOTOS[city.toLowerCase()] ? `/trips/${PHOTOS[city.toLowerCase()]}.jpg` : null)

function editedAgo(iso) {
  const minutes = Math.round((Date.now() - new Date(iso).getTime()) / 60000)
  if (minutes < 1) return 'Edited just now'
  if (minutes < 60) return `Edited ${minutes} min ago`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `Edited ${hours} h ago`
  const days = Math.round(hours / 24)
  if (days < 7) return `Edited ${days} ${days === 1 ? 'day' : 'days'} ago`
  return `Edited ${new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}`
}

function DraftRow({ draft }) {
  const photo = photoFor(draft.destination)
  const missing = draft.missing_fields ?? []
  const ready = draft.status === 'ready'
  const place = [draft.destination, draft.duration_days && `${draft.duration_days} ${draft.duration_days === 1 ? 'day' : 'days'}`]
    .filter(Boolean)
    .join(' · ')

  return (
    <li className="md-row">
      <div className="md-thumb">
        {photo ? <img src={photo} alt="" /> : <span aria-hidden="true">{(draft.destination || draft.title)[0]}</span>}
      </div>

      <div className="md-info">
        <h3>{draft.title}</h3>
        <p>{place || 'Destination not set yet'}</p>
      </div>

      <div className="md-status">
        <span className={`md-badge ${ready ? 'ready' : 'needs'}`}>{ready ? 'Ready to publish' : 'Needs info'}</span>
        {!ready && missing.length > 0 && (
          <span className="md-missing" title={`Missing: ${missing.join(', ')}`}>
            {missing.length} {missing.length === 1 ? 'field' : 'fields'} missing
          </span>
        )}
      </div>

      <span className="md-edited">{editedAgo(draft.updated_at)}</span>

      {/* the draft chat page opens a saved draft at /organizer/drafts/:id */}
      <Link to={`/organizer/drafts/${draft.id}`} className={`md-open ${ready ? 'primary' : ''}`}>
        {ready ? 'Review and publish' : 'Continue'}
        <span className="visually-hidden"> {draft.title}</span>
      </Link>
    </li>
  )
}

export default function MyDrafts() {
  const [tab, setTab] = useState('all')
  const [query, setQuery] = useState('')
  const [drafts, setDrafts] = useState(null)
  const [counts, setCounts] = useState({ all: 0, needs_info: 0, ready: 0 })
  const [allDrafts, setAllDrafts] = useState([]) // for the Chats list in the sidebar
  const [error, setError] = useState('')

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
      setDrafts(res.data.drafts)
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

  return (
    <OrganizerLayout drafts={allDrafts}>
      <div className="md">
        <header className="md-head">
          <div>
            <h1>My drafts</h1>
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
                onClick={() => setTab(t.key)}
              >
                {t.label} <span className="md-count">{counts[t.key]}</span>
              </button>
            ))}
          </div>

          <label className="md-search">
            <SearchIcon />
            <span className="visually-hidden">Search drafts by title</span>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search drafts"
            />
          </label>
        </div>

        {error && <p className="md-error" role="alert">{error}</p>}
        {!error && !shown && <p className="md-muted" aria-live="polite">Loading your drafts…</p>}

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
            {query ? `No drafts match "${query.trim()}".` : 'No drafts in this list right now.'}
          </p>
        )}

        {shown && shown.length > 0 && (
          <ul className="md-list" aria-live="polite">
            {shown.map((d) => (
              <DraftRow key={d.id} draft={d} />
            ))}
          </ul>
        )}
      </div>
    </OrganizerLayout>
  )
}