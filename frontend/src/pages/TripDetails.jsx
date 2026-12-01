import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { request } from '../api/client.js'
import { useAuth } from '../context/AuthContext.jsx'
import TravelerNav from '../components/TravelerNav.jsx'
import './Home.css'
import './TripDetails.css'

// '2026-12-02' -> Date in local time, so the day never shifts
const toDate = s => new Date(`${s}T00:00:00`)

// "2–5 Dec 2026", "30 Dec – 2 Jan 2027" or "30 Dec 2026 – 2 Jan 2027"
function formatRange(start, end) {
  const a = toDate(start)
  const b = toDate(end)
  const month = d => d.toLocaleDateString('en-GB', { month: 'short' })
  if (a.getFullYear() !== b.getFullYear()) {
    return `${a.getDate()} ${month(a)} ${a.getFullYear()} – ${b.getDate()} ${month(b)} ${b.getFullYear()}`
  }
  if (a.getMonth() !== b.getMonth()) {
    return `${a.getDate()} ${month(a)} – ${b.getDate()} ${month(b)} ${b.getFullYear()}`
  }
  return `${a.getDate()}–${b.getDate()} ${month(b)} ${b.getFullYear()}`
}

// "1 day", "3 days, 2 nights"
function formatDuration(start, end) {
  const days = Math.round((toDate(end) - toDate(start)) / 86400000) + 1
  if (days === 1) return '1 day'
  const nights = days - 1
  return `${days} days, ${nights} ${nights === 1 ? 'night' : 'nights'}`
}

function CheckIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  )
}

export default function TripDetails() {
  const { id } = useParams()
  const { user, logout } = useAuth()
  const [trip, setTrip] = useState(null)
  const [loading, setLoading] = useState(true)
  const [notFound, setNotFound] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    setLoading(true)
    setNotFound(false)
    setError('')

    request(`/api/trips/${encodeURIComponent(id)}`).then(res => {
      if (!active) return
      if (res.ok) {
        setTrip(res.data)
      } else if (res.status === 404) {
        setNotFound(true)
      } else {
        setError(res.error || 'Could not load trip details.')
      }
      setLoading(false)
    })

    return () => {
      active = false
    }
  }, [id])

  return (
    <div className="trip-details-page">
      <TravelerNav user={user} logout={logout} />

      <main className="trip-details">
        <Link to="/home" className="trip-back">
          <span aria-hidden="true">‹</span> Back to your matches
        </Link>

        {loading && (
          <section className="trip-state" aria-live="polite">
            <h1>Loading trip details…</h1>
          </section>
        )}

        {!loading && notFound && (
          <section className="trip-state" role="alert">
            <h1>Trip not found</h1>
            <p>This trip may have been removed or is not published yet.</p>
          </section>
        )}

        {!loading && !notFound && error && (
          <section className="trip-state" role="alert">
            <h1>Couldn't load this trip</h1>
            <p>{error}</p>
          </section>
        )}

        {!loading && !notFound && !error && trip && (
          <div className="trip-body">
            <div className="trip-main">
              <div className="trip-photo">
                {trip.image_url
                  ? <img src={trip.image_url} alt={trip.destination} />
                  : <span className="trip-photo-city">{trip.destination}</span>
                }

                <span className="trip-photo-badge">
                  {trip.match_percentage !== null
                    ? `${trip.match_percentage}% match for you`
                    : 'Eligible trip'}
                </span>
              </div>

              <h1 className="trip-title">{trip.title}</h1>

              <section className="trip-section" aria-labelledby="about-heading">
                <h2 id="about-heading">About this trip</h2>
                <p className="trip-text">{trip.description}</p>
              </section>

              <section className="trip-section" aria-labelledby="needs-heading">
                <h2 id="needs-heading">Supports your needs</h2>
                {trip.supports_your_needs?.length > 0 ? (
                  <ul className="trip-needs">
                    {trip.supports_your_needs.map(need => (
                      <li key={need.key}>
                        <CheckIcon />
                        <div>
                          <strong>{need.label}</strong>
                          <p>{need.description}</p>
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="trip-text">You haven't added any accessibility needs to your profile yet.</p>
                )}
              </section>

              <section className="trip-section" aria-labelledby="itinerary-heading">
                <h2 id="itinerary-heading">Itinerary</h2>
                {trip.itinerary?.length > 0 ? (
                  <ol className="trip-timeline">
                    {trip.itinerary.map(day => (
                      <li key={day.day_number}>
                        <span className="trip-timeline-num" aria-hidden="true">{day.day_number}</span>
                        <span className="trip-timeline-day">Day {day.day_number}</span>
                        <h3>{day.title}</h3>
                        <p>{day.text}</p>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="trip-text">The organizer hasn't shared the day-by-day plan yet.</p>
                )}
              </section>
            </div>

            <aside className="trip-reserve" aria-label="Trip details and reservation">
              <p className="trip-price">
                <strong>{Number(trip.price_mad).toLocaleString()} MAD</strong>
                <span> / person</span>
              </p>

              <dl className="trip-facts">
                <div>
                  <dt>Dates</dt>
                  <dd>{formatRange(trip.start_date, trip.end_date)}</dd>
                </div>
                <div>
                  <dt>Departure city</dt>
                  <dd>{trip.departure_city}</dd>
                </div>
                <div>
                  <dt>End city</dt>
                  <dd>{trip.destination}</dd>
                </div>
                <div>
                  <dt>Duration</dt>
                  <dd>{formatDuration(trip.start_date, trip.end_date)}</dd>
                </div>
                <div>
                  <dt>Group size</dt>
                  <dd>Max. {trip.total_spots}</dd>
                </div>
                <div>
                  <dt>Spots left</dt>
                  <dd>{trip.spots_left} of {trip.total_spots}</dd>
                </div>
                <div>
                  <dt>Organized by</dt>
                  <dd>{trip.agency_name}</dd>
                </div>
              </dl>

              <button type="button" className="trip-reserve-btn" disabled>
                Reserve your spot
              </button>
              <p className="trip-reserve-note">Reservations open soon</p>
            </aside>
          </div>
        )}
      </main>
    </div>
  )
}