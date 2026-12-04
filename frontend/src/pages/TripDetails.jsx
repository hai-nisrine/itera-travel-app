import { confetti } from 'party-js'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { request } from '../api/client.js'
import { useAuth } from '../context/AuthContext.jsx'
import TravelerNav from '../components/TravelerNav.jsx'
import ReserveDialog from '../components/ReserveDialog.jsx'
import { formatRange, formatDuration } from '../utils/dates.js'
import './Home.css'
import './TripDetails.css'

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
  const [dialogOpen, setDialogOpen] = useState(false)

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

  function handleReserved(reservationData) {
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      requestAnimationFrame(() => {
        const badge = document.querySelector('.trip-reserved-badge')
        if (badge) confetti(badge)
      })
    }
    setTrip(prev => (prev ? {
      ...prev,
      already_reserved: true,
      reserved_seats: reservationData?.seats ?? prev.reserved_seats,
      spots_left: typeof reservationData?.spots_left === 'number'
        ? reservationData.spots_left
        : Math.max(0, prev.spots_left - (reservationData?.seats || 1))
    } : prev))
  }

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

              {trip.already_reserved ? (
                <div className="trip-reserved-box" role="status">
                  <span className="trip-reserved-badge">Spot reserved</span>
                  <Link to="/dashboard" className="trip-dashboard-link">
                    View in dashboard
                  </Link>
                </div>
              ) : (
                <>
                  <button
                    type="button"
                    className="trip-reserve-btn"
                    disabled={trip.spots_left <= 0}
                    onClick={() => setDialogOpen(true)}
                  >
                    Reserve your spot
                  </button>
                  <p className="trip-reserve-note">
                    {trip.spots_left > 0
                      ? 'No payment is taken on Itera'
                      : 'No spots left on this trip'}
                  </p>
                </>
              )}
            </aside>
          </div>
        )}
      </main>

      <ReserveDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        trip={trip}
        travelerNeeds={trip?.traveler_needs || []}
        onReserved={handleReserved}
      />
    </div>
  )
}
