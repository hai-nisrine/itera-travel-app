import { Link } from 'react-router-dom'
import { formatRange } from '../utils/dates.js'

export default function TripCard({ trip, rank }) {
  return (
    <article className={`traveler-trip-card ${rank === 1 ? 'best-match' : ''}`}>
      <div className="trip-cover">
        {trip.image_url
          ? <img src={trip.image_url} alt={trip.destination} />
          : <span className="trip-cover-city">{trip.destination}</span>
        }

        <span className="match-badge">
          #{rank} {trip.match_percentage !== null
            ? `· ${trip.match_percentage}% match`
            : '· Eligible trip'}
        </span>
      </div>

      <div className="trip-content">
        <h3>{trip.title}</h3>

        <p className="trip-location">
          {trip.departure_city} → {trip.destination}
        </p>

        <p className="trip-dates">
          {formatRange(trip.start_date, trip.end_date)}
        </p>

        <p className="trip-agency">{trip.agency_name}</p>

        <p className="trip-reason">
          {trip.ranked_by === 'ai' && <strong>Why Itera picked it: </strong>}
          {trip.reason}
        </p>

        <div className="trip-footer">
          <div>
            <strong>{trip.price_mad.toLocaleString()} MAD</strong>
            <small> / person</small>
          </div>

          <Link className="view-trip" to={`/trips/${trip.id}`}>
            View trip
          </Link>
        </div>
      </div>
    </article>
  )
}
