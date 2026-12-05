import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { request } from '../api/client.js'
import Toast from './Toast.jsx'
import './NotificationBell.css'

const notificationsPath = '/api/organizer/notifications'

function timeAgo(value) {
  const minutes = Math.max(0, Math.floor((Date.now() - new Date(value)) / 60000))
  if (minutes < 1) return 'Just now'
  if (minutes < 60) return `${minutes} min ago`
  if (minutes < 1440) return `${Math.floor(minutes / 60)} hr ago`

  const days = Math.floor(minutes / 1440)
  return `${days} ${days === 1 ? 'day' : 'days'} ago`
}

function reservationUrl(item) {
  return `/organizer/dashboard?reservation=${item.reservation_id}`
}

export default function NotificationBell() {
  const [open, setOpen] = useState(false)
  const [feed, setFeed] = useState(null)
  const [error, setError] = useState('')
  const [arrival, setArrival] = useState(null)
  const [markingRead, setMarkingRead] = useState(false)

  const buttonRef = useRef(null)
  const mounted = useRef(false)
  const latestRequest = useRef(0)
  const marking = useRef(false)
  const previousFeed = useRef(null)
  const dismissToast = useCallback(() => setArrival(null), [])

  const refresh = useCallback(async () => {
    const requestId = ++latestRequest.current
    const result = await request(notificationsPath)

    if (!mounted.current || requestId !== latestRequest.current) return

    if (!result.ok) {
      setError('Could not load notifications.')
      return
    }

    const next = result.data
    const previous = previousFeed.current
    if (previous && next.unread_count > previous.unread_count) {
      const newest = next.notifications.find((item) => !item.read_at)
      if (newest) setArrival(newest)
    }

    previousFeed.current = next
    setFeed(next)
    setError('')
  }, [])

  useEffect(() => {
    mounted.current = true
    let timer

    function poll() {
      if (!document.hidden && !marking.current) refresh()
    }

    function syncPolling() {
      clearInterval(timer)
      if (document.hidden) return
      poll()
      timer = setInterval(poll, 30000)
    }

    syncPolling()
    document.addEventListener('visibilitychange', syncPolling)

    return () => {
      mounted.current = false
      latestRequest.current += 1
      clearInterval(timer)
      document.removeEventListener('visibilitychange', syncPolling)
    }
  }, [refresh])

  async function handleMarkAllRead() {
    if (marking.current) return
    marking.current = true
    setMarkingRead(true)
    latestRequest.current += 1

    try {
      const result = await request(`${notificationsPath}/read`, { method: 'POST' })
      if (!mounted.current) return

      if (!result.ok) {
        setError('Could not mark notifications as read. Please try again.')
        return
      }

      // Any unread booking returned after this update arrived after the server marked them read.
      previousFeed.current = { unread_count: 0 }
      await refresh()
    } finally {
      marking.current = false
      if (mounted.current) setMarkingRead(false)
    }
  }

  function handleViewReservation() {
    setOpen(false)
    dismissToast()
  }

  function handleKeyDown(event) {
    if (event.key === 'Escape' && open) {
      setOpen(false)
      buttonRef.current?.focus()
    }
  }

  return (
    <div className="org-notifications" onKeyDown={handleKeyDown}>
      <button
        ref={buttonRef}
        type="button"
        className="icon-btn"
        aria-label={`Notifications${feed ? `, ${feed.unread_count} unread` : ''}`}
        aria-expanded={open}
        aria-controls="org-notification-list"
        onClick={() => setOpen((previous) => !previous)}
      >
        <svg
          width="19"
          height="19"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          aria-hidden="true"
        >
          <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9ZM10 20a2 2 0 0 0 4 0" />
        </svg>
        {feed?.unread_count > 0 && <span>{feed.unread_count}</span>}
      </button>

      <section id="org-notification-list" hidden={!open} aria-label="Notifications">
        <div className="org-notification-heading">
          <strong>Notifications</strong>
          {feed?.unread_count > 0 && (
            <button type="button" onClick={handleMarkAllRead} disabled={markingRead}>
              {markingRead ? 'Marking as read…' : 'Mark all as read'}
            </button>
          )}
        </div>

        {error && <p role="status">{error}</p>}
        {!feed && !error && <p>Loading notifications…</p>}
        {feed?.notifications.length === 0 && <p>No bookings yet.</p>}

        {feed?.notifications.map((item) => (
          <article key={item.id}>
            <strong>{item.trip_title}</strong>
            <p>
              {item.traveler_name} reserved {item.seats} {item.seats === 1 ? 'seat' : 'seats'}.
            </p>
            {item.needs.length > 0 && <p>{item.needs.join(', ')}</p>}
            <small>{item.spots_left} spots left · {timeAgo(item.created_at)}</small>
            <p>
              <Link to={reservationUrl(item)} onClick={handleViewReservation}>
                View reservation
              </Link>
            </p>
          </article>
        ))}
      </section>

      <Toast
        duration={10000}
        onDone={dismissToast}
        message={arrival && (
          <span>
            New reservation. {arrival.traveler_name} reserved {arrival.seats}{' '}
            {arrival.seats === 1 ? 'seat' : 'seats'} on {arrival.trip_title}.{' '}
            <Link to={reservationUrl(arrival)} onClick={handleViewReservation}>
              View reservation
            </Link>
          </span>
        )}
      />
    </div>
  )
}