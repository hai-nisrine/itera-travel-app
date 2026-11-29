import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { request } from '../api/client.js'
import { useAuth } from '../context/AuthContext.jsx'
import TravelerNav from '../components/TravelerNav.jsx'
import './TripDetails.css'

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

    request(`/api/trips/${encodeURIComponent(id)}`).then((res) => {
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

      <main className="trip-details-container">
        <Link to="/home" className="trip-back-link">
          <span aria-hidden="true">←</span>
          <span>Back to your matches</span>
        </Link>

        {loading && (
          <section className="trip-state-card" aria-live="polite">
            <h1>Loading trip details…</h1>
            <p>Fetching itinerary and accessibility information.</p>
          </section>
        )}

        {!loading && notFound && (
          <section className="trip-state-card" role="alert">
            <h1>Trip not found</h1>
            <p>This trip may have been removed or is not currently published.</p>
            <Link to="/home" className="trip-not-found-link">
              Back to your matches
            </Link>
          </section>
        )}

        {!loading && !notFound && error && (
          <section className="trip-state-card" role="alert">
            <h1>Unable to load trip</h1>
            <p>{error}</p>
            <Link to="/home" className="trip-not-found-link">
              Back to your matches
            </Link>
          </section>
        )}

        {!loading && !notFound && !error && trip && (
          <div className="trip-details-grid">
            <div>
              <div className="trip-hero-media">
                {trip.image_url ? (
                  <img
                    src={trip.image_url}
                    alt={`${trip.title} in ${trip.destination}`}
                  />
                ) : (
                  <div className="trip-hero-fallback" role="img" aria-label={`${trip.title} in ${trip.destination}`}>
                    {trip.destination}
                  </div>
                )}

                <span className="trip-hero-badge">
                  {trip.match_percentage !== null
                    ? `${trip.match_percentage}% match`
                    : 'Eligible trip'}
                </span>
              </div>

              <header className="trip-header-card">
                <h1>{trip.title}</h1>

                <ul className="trip-meta-list">
                  <li>
                    <strong>Route:</strong> {trip.departure_city} → {trip.destination}
                  </li>
                  <li>
                    <strong>Dates:</strong> {trip.start_date} — {trip.end_date}
                  </li>
                  <li>
                    <strong>Group size:</strong> Up to {trip.total_spots} travelers
                  </li>
                </ul>

                {trip.activities?.length > 0 && (
                  <ul className="trip-activity-tags" aria-label="Included activities">
                    {trip.activities.map((activity) => (
                      <li key={activity.id} className="trip-activity-tag">
                        {activity.name}
                      </li>
                    ))}
                  </ul>
                )}
              </header>

              <section className="trip-section-card" aria-labelledby="about-heading">
                <h2 id="about-heading">About</h2>
                <p className="trip-about-text">{trip.description}</p>
              </section>

              <section className="trip-section-card" aria-labelledby="needs-heading">
                <h2 id="needs-heading">Supports your needs</h2>
                {trip.supports_your_needs?.length > 0 ? (
                  <ul className="trip-needs-list">
                    {trip.supports_your_needs.map((need) => (
                      <li key={need.key} className="trip-need-item">
                        <span className="trip-need-title">{need.label}</span>
                        <p className="trip-need-desc">{need.description}</p>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="trip-about-text">
                    No specific accessibility accommodations were requested in your profile for this trip.
                  </p>
                )}
              </section>

              <section className="trip-section-card" aria-labelledby="itinerary-heading">
                <h2 id="itinerary-heading">Itinerary</h2>
                {trip.itinerary?.length > 0 ? (
                  <ol className="trip-itinerary-list">
                    {trip.itinerary.map((day) => (
                      <li key={day.day_number} className="trip-itinerary-day">
                        <div className="trip-day-header">
                          <span className="trip-day-pill">Day {day.day_number}</span>
                          <h3>{day.title}</h3>
                        </div>
                        <p>{day.text}</p>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="trip-about-text">Day-by-day itinerary details will be shared soon.</p>
                )}
              </section>
            </div>

            <aside className="trip-price-card" aria-label="Trip pricing and booking summary">
              <div className="trip-price-amount">
                <strong>{Number(trip.price_mad).toLocaleString()} MAD</strong>
                <span>/ person</span>
              </div>

              <dl className="trip-price-facts">
                <div className="trip-price-fact">
                  <dt>Organizer</dt>
                  <dd>{trip.agency_name}</dd>
                </div>
                <div className="trip-price-fact">
                  <dt>Departure</dt>
                  <dd>{trip.departure_city}</dd>
                </div>
                <div className="trip-price-fact">
                  <dt>Dates</dt>
                  <dd>{trip.start_date} — {trip.end_date}</dd>
                </div>
                <div className="trip-price-fact">
                  <dt>Spots left</dt>
                  <dd>{trip.spots_left} of {trip.total_spots}</dd>
                </div>
              </dl>

              <button type="button" className="trip-book-btn" disabled>
                Book this trip
              </button>
              <p className="trip-book-note">Booking opens soon</p>
            </aside>
          </div>
        )}
      </main>
    </div>
  )
}
