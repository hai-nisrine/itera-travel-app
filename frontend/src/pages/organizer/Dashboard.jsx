import { useCallback, useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import OrganizerLayout from '../../components/OrganizerLayout.jsx'
import AgencyProfile from '../../components/AgencyProfile.jsx'
import TripReservations from '../../components/TripReservations.jsx'
import Toast from '../../components/Toast.jsx'
import { useAuth } from '../../context/AuthContext.jsx'
import { getDashboard, getAgency, getDrafts } from '../../api/organizer.js'
import './Dashboard.css'

export default function OrganizerDashboard() {
  const { user, updateUser } = useAuth()
  const firstName = user?.name?.split(' ')[0] || 'there'

  const location = useLocation()
  const reservationId = new URLSearchParams(location.search).get('reservation')

  const [data, setData] = useState(null)
  const [agency, setAgency] = useState(null)
  const [drafts, setDrafts] = useState([])
  const [error, setError] = useState('')
  const [toast, setToast] = useState('')
  const clearToast = useCallback(() => setToast(''), [])

  useEffect(() => {
    let active = true

    async function loadDashboard() {
      setError('')

      try {
        const [dash, me, dr] = await Promise.all([
          getDashboard(),
          getAgency(),
          getDrafts(),
        ])

        if (!active) return

        if (!dash.ok || !me.ok) {
          setError(dash.error || me.error || "Your dashboard couldn't load. Try again.")
          return
        }

        setData(dash.data)
        setAgency(me.data)
        if (dr.ok) setDrafts(dr.data.drafts)
      } catch {
        if (active) setError("Your dashboard couldn't load. Try again.")
      }
    }

    loadDashboard()

    return () => {
      active = false
    }
  }, [location.key])

  function handleSaved(saved) {
    setAgency(saved)
    updateUser({
      name: saved.contactName,
      email: saved.email,
      profile: {
        ...user.profile,
        agency_name: saved.agencyName,
        contact_name: saved.contactName,
        city: saved.city,
        phone: saved.phone,
      },
    })
    setToast('Agency profile saved')
  }

  return (
    <OrganizerLayout drafts={drafts}>
      <div className="od">
        <header className="od-head">
          <h1>Dashboard</h1>
          <p>Welcome back, {firstName}. Here's how your published trips are doing.</p>
        </header>

        {error && (
          <p className="od-error" role="alert">{error}</p>
        )}

        {!error && !data && (
          <p className="od-muted" aria-live="polite">Loading your dashboard…</p>
        )}

        {data && agency && (
          <>
            <dl className="od-stats">
              <div>
                <dt>Published trips</dt>
                <dd>{data.totals.published_trips}</dd>
              </div>
              <div>
                <dt>Reservations</dt>
                <dd>{data.totals.reservations}</dd>
              </div>
              <div>
                <dt>Spots left</dt>
                <dd>{data.totals.spots_left}</dd>
              </div>
            </dl>

            <div className="od-grid">
              <section className="od-card" aria-labelledby="trips-heading">
                <h2 id="trips-heading">My trips</h2>

                {data.trips.length === 0 ? (
                  <p className="od-muted">
                    You haven't published a trip yet. Trips you publish from a draft show up here.
                  </p>
                ) : (
                  <ul className="od-trips">
                    {data.trips.map((trip) => (
                      <TripReservations
                        key={trip.id}
                        trip={trip}
                        reservationId={reservationId}
                        navigationKey={location.key}
                      />
                    ))}
                  </ul>
                )}
              </section>

              <section className="od-card" aria-labelledby="agency-heading">
                <h2 id="agency-heading">Agency profile</h2>
                <AgencyProfile agency={agency} onSaved={handleSaved} />
              </section>
            </div>
          </>
        )}
      </div>

      <Toast message={toast} onDone={clearToast} />
    </OrganizerLayout>
  )
}