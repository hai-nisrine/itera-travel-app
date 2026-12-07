import CancelReservationDialog from '../components/CancelReservationDialog.jsx'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { request } from '../api/client.js'
import { useAuth } from '../context/AuthContext.jsx'
import TravelerNav from '../components/TravelerNav.jsx'
import TravelerProfilePanel from '../components/TravelerProfilePanel.jsx'
import { formatRange, formatDuration } from '../utils/dates.js'
import './Home.css' // the nav's styles, so they load even when this page is opened first
import './TravelerDashboard.css'

const needLabels = {
  wheelchair_mobility_accessible: 'Wheelchair access',
  visual_assistance: 'Visual assistance',
  deaf_sign_support: 'Sign-language support',
  sensory_friendly: 'Sensory-friendly',
  trained_personal_assistant: 'Personal assistant',
  service_animal_support: 'Service animal support',
  medical_equipment_storage: 'Medical equipment storage',
}

function DashboardPlaceholder({ profile = false }) {
  return (
    <div role="status" className="dashboard-placeholder">
      <span className="profile-sr-only">
        {profile ? 'Loading profile' : 'Loading reservations'}
      </span>
      {profile ? (
        <div className="placeholder-profile" aria-hidden="true">
          {[1, 2, 3, 4, 5, 6].map(row => <i key={row} />)}
        </div>
      ) : (
        [1, 2].map(row => (
          <div className="placeholder-trip" key={row} aria-hidden="true">
            <i className="placeholder-photo" />
            <div><i /><i /><i /></div>
          </div>
        ))
      )}
    </div>
  )
}

function ReservationCard({ trip, past = false, onCancel, busy }) {
  const status = trip.status === 'cancelled'
    ? 'Cancelled'
    : past ? 'Completed' : 'Spot reserved'

  return (
    <article className="reservation-card">
      {trip.image_url && <img src={trip.image_url} alt="" />}
      <div className="reservation-info">
        <span className="reservation-status">{status}</span>
        <h4>{trip.title}</h4>
        <p>{formatRange(trip.start_date, trip.end_date)} · {formatDuration(trip.start_date, trip.end_date)}</p>
        <p>{trip.seats} {trip.seats === 1 ? 'seat' : 'seats'} · {trip.agency_name}</p>
        <div>
          {trip.supported_needs.map(key => (
            <span className="profile-chip" key={key}>{needLabels[key] || key}</span>
          ))}
        </div>
      </div>
      <div className="reservation-summary">
        <Link to={`/trips/${trip.trip_id}`} aria-label={`View trip: ${trip.title}`}>View trip</Link>
        <strong>{trip.total_mad.toLocaleString('en-GB')} MAD</strong>
        <small>Total</small>
        {!past && (
          <button
            type="button"
            className="reservation-cancel"
            disabled={busy}
            aria-label={`Cancel reservation for ${trip.title}`}
            onClick={event => onCancel(trip, event.currentTarget)}
          >
            {busy ? 'Cancelling…' : 'Cancel reservation'}
          </button>
        )}
      </div>
    </article>
  )
}

export default function TravelerDashboard() {
  const { user, logout } = useAuth()
  const [profile, setProfile] = useState(null)
  const [reservations, setReservations] = useState(null)
  const [profileError, setProfileError] = useState('')
  const [reservationError, setReservationError] = useState('')

  const [cancellingId, setCancellingId] = useState(null)
  const [cancelMessage, setCancelMessage] = useState('')

  const [tripToCancel, setTripToCancel] = useState(null)
  const [cancelError, setCancelError] = useState('')

  const pageHeading = useRef(null)
const reservationsHeading = useRef(null)
const focusAfterDialog = useRef(null)

useEffect(() => {
  document.title = 'Traveler dashboard | Itera'
  pageHeading.current?.focus()
}, [])

function askToCancel(trip, button) {
  focusAfterDialog.current = button
  setCancelError('')
  setCancelMessage('')
  setTripToCancel(trip)
}

  async function handleCancel() {
    const trip = tripToCancel
    if (!trip || cancellingId !== null) return
    setCancelError('')

    setCancellingId(trip.id)
    setCancelMessage('')

    const result = await request(`/api/users/me/reservations/${trip.id}`, {
      method: 'DELETE',
    })

    setCancellingId(null)
    if (!result.ok) {
      setCancelError(result.error)
      return
    }
    focusAfterDialog.current = reservationsHeading.current
    setReservations(current => ({
      upcoming: current.upcoming.filter(item => item.id !== trip.id),
      past: [{ ...trip, status: 'cancelled' }, ...current.past.filter(item => item.id !== trip.id)],
    }))
    setTripToCancel(null)
    setCancelMessage(`Reservation cancelled for ${trip.title}.`)
  }

  useEffect(() => {
    let active = true

    request('/api/users/me/profile').then(result => {
      if (!active) return
      if (result.ok) setProfile(result.data.profile)
      else setProfileError(result.error)
    })

    request('/api/users/me/reservations').then(result => {
      if (!active) return
      if (result.ok) setReservations(result.data)
      else setReservationError(result.error)
    })

    return () => { active = false }
  }, [])

  return (
    <div className="traveler-dashboard">
      <TravelerNav user={user} logout={logout} />
      <main className="dashboard-content">
        <h1 ref={pageHeading} tabIndex={-1}>
  <span className="profile-sr-only">Traveler dashboard. </span>
  Hi {profile?.display_name || profile?.username || user?.name}
</h1>
        <p>Your reservations and the details Itera uses to match you.</p>

        <div className="dashboard-columns">
          <section aria-labelledby="reservations-heading">
            <div role="status">{cancelMessage}</div>
            <div className="reservations-heading">
             <h2 id="reservations-heading" ref={reservationsHeading} tabIndex={-1}>
  My reservations
</h2>
              {reservations && <span>{reservations.upcoming.length} upcoming</span>}
            </div>

            {reservationError && <p role="alert">{reservationError}</p>}
            {!reservations && !reservationError && <DashboardPlaceholder />}

            {reservations && (
              <>
                <h3>Upcoming trips</h3>
                {reservations.upcoming.length === 0 && <p>No upcoming reservations.</p>}
                {reservations.upcoming.map(trip => <ReservationCard key={trip.id} trip={trip} onCancel={askToCancel} busy={cancellingId === trip.id} />)}

                {reservations.past.length > 0 && (
                  <>
                    <h3>Past trips and cancellations</h3>
                    {reservations.past.map(trip => <ReservationCard key={trip.id} trip={trip} past />)}
                  </>
                )}
              </>
            )}
          </section>

          {profile
            ? <TravelerProfilePanel profile={profile} onSaved={setProfile} />
            : <section><h2>My profile</h2>{profileError ? <p role="alert">{profileError}</p> : <DashboardPlaceholder profile />}</section>}
        </div>
              <CancelReservationDialog
          trip={tripToCancel}
          busy={cancellingId !== null}
          error={cancelError}
          onKeep={() => setTripToCancel(null)}
          onClosed={() => focusAfterDialog.current?.focus()}
          onConfirm={handleCancel}
        />
      </main>
    </div>
  )
}
