import { useEffect, useRef, useState } from 'react'
import { request } from '../api/client.js'
import { useAuth } from '../context/AuthContext.jsx'

import TravelerNav from '../components/TravelerNav.jsx'
import SearchBar from '../components/SearchBar.jsx'
import PreferenceSidebar from '../components/PreferenceSidebar.jsx'
import TripCard from '../components/TripCard.jsx'
import EmptyState from '../components/EmptyState.jsx'

import './Home.css'

const destinations = [
  'Agadir', 'Casablanca', 'Chefchaouen', 'Essaouira',
  'Fes', 'Ifrane', 'Marrakech', 'Merzouga',
  'Ouarzazate', 'Rabat', 'Tangier', 'Toubkal'
]

export default function Home() {
  const { user, logout } = useAuth()

  const [trips, setTrips] = useState([])
  const [activities, setActivities] = useState([])
  const [preferences, setPreferences] = useState(null)
  const [loading, setLoading] = useState(true)
  const [updating, setUpdating] = useState(false)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)

  const savedPreferences = useRef('')
  const saveQueue = useRef(Promise.resolve())

  useEffect(() => {
    let active = true

    async function initialize() {
      const [activityResult, preferenceResult, matchResult] =
        await Promise.all([
          request('/api/activities'),
          request('/api/users/me/preferences'),
          request('/api/matches')
        ])

      if (!active) return

      const failure = [activityResult, preferenceResult, matchResult]
        .find(result => !result.ok)

      if (failure) {
        setError(failure.error || 'Could not load your homepage.')
      } else {
        setActivities(activityResult.data)
        savedPreferences.current = JSON.stringify(preferenceResult.data)
        setPreferences(preferenceResult.data)
        setTrips(matchResult.data)
      }

      setLoading(false)
    }

    initialize()

    return () => { active = false }
  }, [])

  useEffect(() => {
    if (!preferences) return

    const snapshot = JSON.stringify(preferences)

    if (snapshot === savedPreferences.current) {
      setUpdating(false)
      return
    }

    if (preferences.start_date && preferences.end_date &&
        preferences.end_date < preferences.start_date) {
      setError('The return date must be after the departure date.')
      setUpdating(false)
      return
    }

    let active = true

    setUpdating(true)
    setError('')

    const timer = setTimeout(() => {
      saveQueue.current = saveQueue.current
        .catch(() => {})
        .then(async () => {
          if (!active) return

          const saved = await request('/api/users/me/preferences', {
            method: 'PUT',
            body: preferences
          })

          if (!saved.ok) {
            if (active) {
              setError(saved.error)
              setUpdating(false)
            }
            return
          }

          savedPreferences.current = snapshot

          if (!active) return

          const matches = await request('/api/matches')

          if (!active) return

          if (matches.ok) {
            setTrips(matches.data)
          } else {
            setError(matches.error)
            savedPreferences.current = ''
          }

          setUpdating(false)
        })
    }, 400)

    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [preferences, retry])

  function updatePreference(field, value) {
    setPreferences(previous => ({
      ...previous,
      [field]: value
    }))
  }

  return (
    <main className="traveler-home">
      <TravelerNav user={user} logout={logout} />

      <section className="traveler-hero">
        <h1>Find your accessible trip</h1>

        {preferences && (
          <SearchBar
            preferences={preferences}
            destinations={destinations}
            onChange={updatePreference}
          />
        )}
      </section>

      {loading && (
        <p className="traveler-message" role="status">
          Loading your trip recommendations…
        </p>
      )}

      {error && (
        <p className="traveler-error" role="alert">
          {error}{' '}
          {preferences && (
            <button onClick={() => setRetry(value => value + 1)}>
              Retry
            </button>
          )}
        </p>
      )}

      {preferences && (
        <div className="traveler-layout">
          <PreferenceSidebar
            activities={activities}
            selectedIds={preferences.activity_ids}
            profile={user?.profile}
            onChange={ids => updatePreference('activity_ids', ids)}
          />

          <section
            className="traveler-results"
            aria-live="polite"
            aria-busy={updating}
          >
            <h2>Top 3 trips for you</h2>

            <p className="results-subtitle">
              Every match supports your stated accessibility needs.
              Pick preferences to narrow your results.
            </p>

            {updating && (
              <p role="status">Updating recommendations…</p>
            )}

            {!updating && !error && (
              <>
                <div className="traveler-trip-grid">
                  {trips.map((trip, index) => (
                    <TripCard
                      key={trip.id}
                      trip={trip}
                      rank={index + 1}
                    />
                  ))}
                </div>

                {trips.length < 3 && (
                  <EmptyState count={trips.length} />
                )}
              </>
            )}
          </section>
        </div>
      )}
    </main>
  )
}
