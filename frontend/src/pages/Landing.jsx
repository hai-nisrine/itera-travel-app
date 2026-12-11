import { useState, useEffect } from 'react'
import { request } from '../api/client.js'
import { Link, useNavigate } from 'react-router-dom'
import logo from '../assets/itera-logo.png'
import './Landing.css'

const accessibilityNeeds = {
  wheelchair_mobility_accessible: 'Wheelchair access',
  visual_assistance: 'Visual assistance',
  deaf_sign_support: 'Sign-language support',
  sensory_friendly: 'Sensory-friendly',
  trained_personal_assistant: 'Personal assistant',
  service_animal_support: 'Service animal',
  medical_equipment_storage: 'Medical equipment'
}
export default function Landing() {
const navigate = useNavigate()
const [selectedNeeds, setSelectedNeeds] = useState([])
const [prompt, setPrompt] = useState('')

function toggleNeed(need) {
  setSelectedNeeds(previous =>
    previous.includes(need)
      ? previous.filter(item => item !== need)
      : [...previous, need]
  )
}

function handleTraveler() {
  sessionStorage.setItem(
    'landingNeeds',
    JSON.stringify(selectedNeeds)
  )
  navigate('/signup')
}

function handleAgency() {
  sessionStorage.setItem('landingPrompt', prompt.trim())
  navigate('/signup?role=agency')
}
const [featuredTrips, setFeaturedTrips] = useState([])
const [tripsLoading, setTripsLoading] = useState(true)
const [tripsError, setTripsError] = useState('')

useEffect(() => {
  async function loadFeaturedTrips() {
    const res = await request('/api/trips/featured')

    if (res.ok) {
      setFeaturedTrips(res.data)
    } else {
      setTripsError('Could not load featured trips.')
    }

    setTripsLoading(false)
  }

  loadFeaturedTrips()
}, [])
  return (
    <main className="landing">
      <nav className="landing-nav" aria-label="Main navigation">
        <Link to="/" className="landing-logo">
          <img src={logo} alt="Itera home" />
        </Link>

        <div className="landing-nav-links">
          <a href="#trips">Find trips</a>
          <a href="#how-it-works">How it works</a>
          <a href="#agencies">For agencies</a>
        </div>

        <div className="landing-nav-actions">
          <Link to="/login" className="nav-login">Log in</Link>
          <Link to="/signup" className="nav-signup">Sign up</Link>
        </div>
      </nav>

      <section className="landing-hero">
        <div className="landing-hero-content">
          <h1>
            Morocco, planned
            <br />
            around <span>how you travel</span>
          </h1>

          <p>
            Accessible group trips from local agencies,
            matched to every one of your needs.
          </p>
        </div>

        <div className="landing-hero-image">
          <img
            src="/trips/riad-courtyard.jpg"
            alt="Traditional Moroccan riad courtyard with intricate architecture and a central fountain"
          />
        </div>
      </section>
      <section className="landing-options">
  <article className="landing-option-card" id="trips">
    <h2>I'm traveling</h2>
    <p>Tell us what you need to travel comfortably.</p>

    <div className="landing-needs">
      {Object.entries(accessibilityNeeds).map(([key, label]) => (
        <button
          key={key}
          type="button"
          className="landing-need"
          aria-pressed={selectedNeeds.includes(key)}
          onClick={() => toggleNeed(key)}
        >
          {label}
        </button>
      ))}
    </div>

    <button
      className="landing-cta traveler-cta"
      onClick={handleTraveler}
    >
      See matching trips →
    </button>
  </article>

  <article className="landing-option-card" id="agencies">
    <h2>I run trips</h2>
    <p>Describe your trip. Itera helps you build your listing.</p>

    <label htmlFor="landing-prompt">Describe your trip</label>
    <textarea
      id="landing-prompt"
      value={prompt}
      onChange={(e) => setPrompt(e.target.value)}
      placeholder="A three-day trip to Marrakech with accessible accommodation..."
      rows={4}
    />

    <button
      className="landing-cta agency-cta"
      onClick={handleAgency}
      disabled={!prompt.trim()}
    >
      Start listing →
    </button>
  </article>
</section>
<section className="landing-featured">
  <h2>Featured trips</h2>
  <p>Discover accessible experiences across Morocco.</p>

  {tripsLoading && <p role="status">Loading trips…</p>}

  {tripsError && <p role="alert">{tripsError}</p>}

  {!tripsLoading && !tripsError && featuredTrips.length === 0 && (
    <p>No upcoming trips are available right now.</p>
  )}

  <div className="featured-grid">
    {featuredTrips.map(trip => (
      <article className="featured-card" key={trip.id}>
        <img
          src={trip.image_url}
          alt={trip.destination}
          loading="lazy"
        />

        <div className="featured-content">
          <span className="featured-destination">
            {trip.destination}
          </span>

          <h3>{trip.title}</h3>

          <p>From {Number(trip.price_mad).toLocaleString()} MAD</p>

          <Link to="/signup" className="featured-link">
            Explore trip →
          </Link>
        </div>
      </article>
    ))}
  </div>
</section>
<section className="landing-how" id="how-it-works">
  <h2>Type. Accept. Enjoy.</h2>
  <p>Accessible travel made simpler.</p>

  <div className="landing-steps">
    <article>
      <span>01</span>
      <h3>Type</h3>
      <p>Tell us your accessibility needs and travel preferences.</p>
    </article>

    <article>
      <span>02</span>
      <h3>Accept</h3>
      <p>Discover your top three personalized trip recommendations.</p>
    </article>

    <article>
      <span>03</span>
      <h3>Enjoy</h3>
      <p>Reserve your preferred trip and explore Morocco.</p>
    </article>
  </div>
</section>
    </main>
  )
}
