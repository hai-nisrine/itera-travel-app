import { useState, useEffect, useRef, useCallback } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { HugeiconsIcon } from '@hugeicons/react'
import {
  WheelchairIcon,
  ViewIcon,
  SignLanguageCIcon,
  Pulse01Icon,
  UserMultipleIcon,
  PawPrintIcon,
  FirstAidKitIcon,
  PencilEdit02Icon,
  ArrowRight01Icon,
  ArrowLeft01Icon,
  Tick02Icon,
} from '@hugeicons/core-free-icons'
import { request } from '../api/client.js'
import logo from '../assets/itera-logo.png'
import './Landing.css'

// The seven needs, in the same order (and with the same keys) as the backend columns
const NEEDS = [
  { key: 'wheelchair_mobility_accessible', label: 'Wheelchair access', short: 'Wheelchair', icon: WheelchairIcon },
  { key: 'visual_assistance', label: 'Visual assistance', short: 'Visual assistance', icon: ViewIcon },
  { key: 'deaf_sign_support', label: 'Sign language', short: 'Sign language', icon: SignLanguageCIcon },
  { key: 'sensory_friendly', label: 'Sensory-friendly', short: 'Sensory-friendly', icon: Pulse01Icon },
  { key: 'trained_personal_assistant', label: 'Personal assistant', short: 'Personal assistant', icon: UserMultipleIcon },
  { key: 'service_animal_support', label: 'Service animals', short: 'Service animals', icon: PawPrintIcon },
  { key: 'medical_equipment_storage', label: 'Medical storage', short: 'Medical storage', icon: FirstAidKitIcon },
]

const AGENCY_EXAMPLE =
  'Desert trip leaving Fès mid December, 3 days, 10 people, wheelchair-friendly camp…'

function Icon({ icon, size = 18 }) {
  return <HugeiconsIcon icon={icon} size={size} strokeWidth={1.8} aria-hidden="true" />
}

/* ---------- Trip coverflow ---------- */

function tripNeeds(trip) {
  return NEEDS.filter(n => trip[n.key] === true)
}

function TripCoverflow({ trips }) {
  const [active, setActive] = useState(0)
  const pointer = useRef(null)
  const n = trips.length

  // start centred on the middle card, like the mockup
  useEffect(() => {
    setActive(Math.floor(n / 2))
  }, [n])

  const go = useCallback(step => {
    setActive(a => (a + step + n) % n)
  }, [n])

  // signed distance from the centred card, wrapping round so there are always neighbours on both sides
  function offsetOf(i) {
    let d = i - active
    const half = Math.floor(n / 2)
    if (d > half) d -= n
    if (d < -half) d += n
    // with an even count, keep the extra card on the right
    if (n % 2 === 0 && d === -half) d += n
    return d
  }

  function onKeyDown(e) {
    if (e.key === 'ArrowRight') { e.preventDefault(); go(1) }
    if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1) }
  }

  function onPointerDown(e) {
    pointer.current = e.clientX
  }

  function onPointerUp(e) {
    if (pointer.current === null) return
    const dx = e.clientX - pointer.current
    pointer.current = null
    if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1)
  }

  const current = trips[active]

  return (
    <div
      className="coverflow"
      role="region"
      aria-roledescription="carousel"
      aria-label="Featured trips"
      onKeyDown={onKeyDown}
    >
      <div
        className="coverflow-track"
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={() => { pointer.current = null }}
      >
        {trips.map((trip, i) => {
          const d = offsetOf(i)
          const dist = Math.abs(d)
          const needs = tripNeeds(trip)
          const isActive = d === 0
          return (
            <article
              key={trip.id}
              className={`cover-card${isActive ? ' is-active' : ''}`}
              data-dist={Math.min(dist, 3)}
              style={{ '--d': d, '--dist': dist }}
              aria-roledescription="slide"
              aria-label={`${i + 1} of ${n}: ${trip.title}`}
              aria-hidden={dist > 1 ? 'true' : undefined}
              onClick={() => { if (!isActive) setActive(i) }}
            >
              <img src={trip.image_url} alt="" loading="lazy" draggable="false" />
              <span className="cover-price">
                {Number(trip.price_mad).toLocaleString('en-US')} MAD
              </span>

              <div className="cover-body">
                <h3>{trip.title}</h3>
                <ul className="cover-tags" aria-label="Supported needs">
                  {needs.map(need => (
                    <li key={need.key}>
                      <Icon icon={Tick02Icon} size={12} />
                      {need.short}
                    </li>
                  ))}
                </ul>
                <Link
                  to="/signup"
                  className="cover-link"
                  tabIndex={dist > 1 ? -1 : undefined}
                  onClick={e => {
                    // a side card's first click brings it to the centre
                    if (!isActive) { e.preventDefault(); setActive(i) }
                  }}
                >
                  View trip<span className="sr-only">: {trip.title}</span>
                </Link>
              </div>
            </article>
          )
        })}
      </div>

      <div className="coverflow-controls">
        <button type="button" className="round-btn" onClick={() => go(-1)} aria-label="Previous trip">
          <Icon icon={ArrowLeft01Icon} />
        </button>
        <Link to="/signup" className="view-all">View all trips</Link>
        <button type="button" className="round-btn" onClick={() => go(1)} aria-label="Next trip">
          <Icon icon={ArrowRight01Icon} />
        </button>
      </div>

      <p className="sr-only" aria-live="polite">
        {current ? `Showing ${current.title}, trip ${active + 1} of ${n}` : ''}
      </p>
    </div>
  )
}

/* ---------- Page ---------- */

export default function Landing() {
  const navigate = useNavigate()
  const [selectedNeeds, setSelectedNeeds] = useState([])
  const [prompt, setPrompt] = useState('')
  const [featuredTrips, setFeaturedTrips] = useState([])
  const [tripsLoading, setTripsLoading] = useState(true)
  const [tripsError, setTripsError] = useState('')

  useEffect(() => {
    async function loadFeaturedTrips() {
      const res = await request('/api/trips/featured')
      if (res.ok) setFeaturedTrips(res.data)
      else setTripsError('Could not load featured trips.')
      setTripsLoading(false)
    }
    loadFeaturedTrips()
  }, [])

  function toggleNeed(need) {
    setSelectedNeeds(previous =>
      previous.includes(need)
        ? previous.filter(item => item !== need)
        : [...previous, need]
    )
  }

  function handleTraveler() {
    sessionStorage.setItem('landingNeeds', JSON.stringify(selectedNeeds))
    navigate('/signup')
  }

  function handleAgency(e) {
    e.preventDefault()
    sessionStorage.setItem('landingPrompt', prompt.trim())
    navigate('/signup?role=agency')
  }

  return (
    <div className="landing" id="top">
      <a href="#main" className="skip-link">Skip to content</a>

      <header className="l-nav">
        <div className="l-wrap l-nav-inner">
          <Link to="/" className="l-brand" aria-label="Itera home">
            <img src={logo} alt="" />
            <span>Itera</span>
          </Link>

          <nav aria-label="Main navigation" className="l-nav-links">
            <a href="#trips">Find trips</a>
            <a href="#how-it-works">How it works</a>
            <a href="#start">For agencies</a>
          </nav>

          <div className="l-nav-actions">
            <Link to="/login" className="l-login">Log in</Link>
            <Link to="/signup" className="btn btn-ink btn-sm">Sign up</Link>
          </div>
        </div>
      </header>

      <main id="main">
        {/* Hero */}
        <section className="l-hero l-wrap" aria-labelledby="hero-title">
          <div className="l-hero-copy">
            <h1 id="hero-title" className="enter enter-1">
              Morocco, planned
              <br />
              around{' '}
              <span className="l-script">
                how you travel
                <svg viewBox="0 0 300 18" preserveAspectRatio="none" aria-hidden="true" focusable="false">
                  <path d="M3 13 C 60 4, 140 3, 297 9" />
                </svg>
              </span>
            </h1>
            <p className="enter enter-2">
              Accessible group trips from local agencies, matched to every one of your needs.
            </p>
          </div>

          <div className="l-hero-photo enter-photo">
            <img
              src="/trips/chefchaouen.jpg"
              alt="A blue-washed courtyard in Chefchaouen, with steps, potted plants and an arched door"
            />
          </div>
        </section>

        {/* The two ways in */}
        <section className="l-start l-wrap" id="start" aria-label="Get started">
          <article className="l-panel">
            <header className="l-panel-head">
              <span className="l-panel-icon is-orange"><Icon icon={WheelchairIcon} size={20} /></span>
              <div>
                <h2>I'm traveling</h2>
                <p>Pick your needs, see your top 3 trips</p>
              </div>
            </header>

            <fieldset className="l-needs">
              <legend className="sr-only">Your accessibility needs</legend>
              {NEEDS.map(need => {
                const on = selectedNeeds.includes(need.key)
                return (
                  <button
                    key={need.key}
                    type="button"
                    className="l-need"
                    aria-pressed={on}
                    onClick={() => toggleNeed(need.key)}
                  >
                    <span className="l-need-icon"><Icon icon={need.icon} size={15} /></span>
                    {need.label}
                  </button>
                )
              })}
            </fieldset>

            <div className="l-panel-foot">
              <button type="button" className="btn btn-orange" onClick={handleTraveler}>
                See matching trips <Icon icon={ArrowRight01Icon} size={16} />
              </button>
            </div>
          </article>

          <form className="l-panel" onSubmit={handleAgency}>
            <header className="l-panel-head">
              <span className="l-panel-icon is-purple"><Icon icon={PencilEdit02Icon} size={20} /></span>
              <div>
                <h2>I run trips</h2>
                <p>Describe a trip, Itera writes the listing</p>
              </div>
            </header>

            <label htmlFor="landing-prompt" className="sr-only">Describe your trip</label>
            <div className="l-prompt">
              <textarea
                id="landing-prompt"
                value={prompt}
                onChange={e => setPrompt(e.target.value)}
                placeholder={AGENCY_EXAMPLE}
                rows={3}
                aria-describedby="landing-prompt-hint"
              />
              <span id="landing-prompt-hint">Itera asks about anything missing</span>
            </div>

            <div className="l-panel-foot">
              <button type="submit" className="btn btn-purple">
                Start listing <Icon icon={ArrowRight01Icon} size={16} />
              </button>
            </div>
          </form>
        </section>

        {/* Featured trips */}
        <section className="l-trips" id="trips" aria-labelledby="trips-title">
          <div className="l-wrap l-head-center">
            <h2 id="trips-title">Trips with their accessibility spelled out</h2>
            <p>Each card shows what the agency supports.</p>
          </div>

          {tripsLoading && <p className="l-state" role="status">Loading trips…</p>}
          {tripsError && <p className="l-state" role="alert">{tripsError}</p>}
          {!tripsLoading && !tripsError && featuredTrips.length === 0 && (
            <p className="l-state">No upcoming trips are available right now.</p>
          )}
          {featuredTrips.length > 0 && <TripCoverflow trips={featuredTrips} />}
        </section>

        {/* How it works */}
        <section className="l-how l-wrap" id="how-it-works" aria-labelledby="how-title">
          <h2 id="how-title">How it works</h2>

          <div className="l-lane is-orange">
            <h3 className="l-lane-title">For travelers</h3>
            <ol>
              <li><span>1</span><strong>Tell us your needs</strong><small>Tick them once, change them any time.</small></li>
              <li><span>2</span><strong>See your top 3 trips</strong><small>Each with a line on why it fits you.</small></li>
              <li><span>3</span><strong>Reserve your spot</strong><small>The agency gets your needs with it.</small></li>
            </ol>
          </div>

          <div className="l-lane is-purple">
            <h3 className="l-lane-title">For travel agencies</h3>
            <ol>
              <li><span>1</span><strong>Describe your trip</strong><small>In your own words, one message.</small></li>
              <li><span>2</span><strong>Answer a few questions</strong><small>Only about what the listing is missing.</small></li>
              <li><span>3</span><strong>Publish and see who reserved</strong><small>With each traveler's needs up front.</small></li>
            </ol>
          </div>
        </section>

        {/* Closing band */}
        <section className="l-wrap" aria-labelledby="close-title">
          <div className="l-close">
            <img src="/trips/essaouira-riad.jpg" alt="" loading="lazy" />
            <div className="l-close-copy">
              <h2 id="close-title">Every trip should fit the person taking it</h2>
              <p>Find one that fits you, or list one that fits someone else.</p>
              <div className="l-close-actions">
                <Link to="/signup" className="btn btn-orange">
                  Find trips <Icon icon={ArrowRight01Icon} size={16} />
                </Link>
                <Link to="/signup?role=agency" className="btn btn-white">List a trip</Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="l-footer">
        <div className="l-wrap">
          <div className="l-footer-top">
            <div className="l-footer-brand">
              <Link to="/" className="l-brand" aria-label="Itera home">
                <img src={logo} alt="" />
                <span>Itera</span>
              </Link>
              <p>Accessible group travel in Morocco, matched to what you need.</p>
            </div>

            <nav aria-label="Travelers">
              <h2>Travelers</h2>
              <a href="#trips">Find trips</a>
              <a href="#how-it-works">How matching works</a>
              <Link to="/login">My reservations</Link>
            </nav>

            <nav aria-label="Agencies">
              <h2>Agencies</h2>
              <Link to="/signup?role=agency">List a trip</Link>
              <Link to="/login">Agency dashboard</Link>
            </nav>

            <nav aria-label="Account">
              <h2>Account</h2>
              <Link to="/login">Log in</Link>
              <Link to="/signup">Sign up</Link>
              <a href="#top">Back to top</a>
            </nav>
          </div>

          <div className="l-footer-bottom">
            <p>Accessibility details are described by each agency. Itera doesn't verify licenses.</p>
            <p>© 2026 Itera</p>
          </div>
        </div>
      </footer>
    </div>
  )
}
