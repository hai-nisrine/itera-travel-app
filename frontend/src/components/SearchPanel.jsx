import { useEffect, useId, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { searchChats } from '../api/organizer.js'
import { SearchIcon, ChatIcon } from './Icons.jsx'
import './SearchPanel.css'

// Wraps every match of the search words in <mark>
function Highlight({ text, q }) {
  if (!q) return text
  const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const parts = text.split(new RegExp(`(${escaped})`, 'gi'))
  return parts.map((part, i) => (part.toLowerCase() === q.toLowerCase() ? <mark key={i}>{part}</mark> : part))
}

// Search chats: a box over the page. Arrow keys move, Enter opens the chat, Esc closes.
export default function SearchPanel({ onClose }) {
  const navigate = useNavigate()
  const id = useId()
  const inputRef = useRef(null)
  const [q, setQ] = useState('')
  const [results, setResults] = useState([])
  const [active, setActive] = useState(0)
  const [state, setState] = useState('idle') // idle | loading | done | error
  const [error, setError] = useState('')

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  // search 250 ms after typing stops; ignore answers to older searches
  useEffect(() => {
    const term = q.trim()
    if (term.length < 2) {
      setResults([])
      setState('idle')
      return
    }
    let stale = false
    setState('loading')
    const timer = setTimeout(async () => {
      const res = await searchChats(term)
      if (stale) return
      if (res.ok) {
        setResults(res.data.results)
        setActive(0)
        setState('done')
      } else {
        setError(res.error)
        setState('error')
      }
    }, 250)
    return () => {
      stale = true
      clearTimeout(timer)
    }
  }, [q])

  function open(result) {
    onClose()
    navigate(`/organizer/drafts/${result.draftId}`)
  }

  function handleKeyDown(e) {
    if (e.key === 'Escape') {
      e.preventDefault()
      onClose()
    } else if (e.key === 'ArrowDown' && results.length) {
      e.preventDefault()
      setActive((a) => (a + 1) % results.length)
    } else if (e.key === 'ArrowUp' && results.length) {
      e.preventDefault()
      setActive((a) => (a - 1 + results.length) % results.length)
    } else if (e.key === 'Enter' && results[active]) {
      e.preventDefault()
      open(results[active])
    } else if (e.key === 'Tab') {
      // focus stays in the search box while the panel is open
      e.preventDefault()
    }
  }

  const term = q.trim()
  const optionId = (i) => `${id}-result-${i}`

  return (
    <div className="chatsearch-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="chatsearch-panel" role="dialog" aria-modal="true" aria-label="Search chats">
        <div className="chatsearch-field">
          <SearchIcon />
          <input
            ref={inputRef}
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Search your chats…"
            aria-label="Search chats"
            role="combobox"
            aria-expanded={results.length > 0}
            aria-controls={`${id}-results`}
            aria-activedescendant={results.length ? optionId(active) : undefined}
            aria-autocomplete="list"
            maxLength={100}
          />
          <button type="button" className="chatsearch-esc" onClick={onClose} aria-label="Close search">
            Esc
          </button>
        </div>

        <p className="chatsearch-count" aria-live="polite">
          {term.length < 2
            ? 'Type at least 2 characters.'
            : state === 'loading'
              ? 'Searching…'
              : state === 'error'
                ? error
                : results.length === 0
                  ? `No chats mention "${term}".`
                  : `${results.length} chat${results.length === 1 ? '' : 's'}`}
        </p>

        {results.length > 0 && (
          <ul className="chatsearch-results" id={`${id}-results`} role="listbox" aria-label="Matching chats">
            {results.map((r, i) => (
              <li
                key={r.draftId}
                id={optionId(i)}
                role="option"
                aria-selected={i === active}
                className={'chatsearch-result' + (i === active ? ' active' : '')}
                onMouseEnter={() => setActive(i)}
                onClick={() => open(r)}
              >
                <ChatIcon size={16} />
                <span className="chatsearch-result-text">
                  <span className="chatsearch-result-title">{r.title}</span>
                  <span className="chatsearch-result-snippet">
                    <Highlight text={r.snippet} q={term} />
                  </span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
