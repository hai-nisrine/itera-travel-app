import { useState } from 'react'
import { formatRange } from '../utils/dates.js'

const reservedOn = (iso) =>
  new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })

function Chevron() {
  return (
    <svg
      className="od-chevron"
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M6 9l6 6 6-6" />
    </svg>
  )
}

// One published trip. Starts closed and opens to the "Who reserved" table.
// On phones the table turns into one labeled card per traveler (see Dashboard.css).
export default function TripReservations({ trip }) {
  const [open, setOpen] = useState(false)
  const panelId = `who-reserved-${trip.id}`
  const count = trip.reservations.length

  return (
    <li className="od-trip">
      <div className="od-trip-row">
        {/* decorative: the trip title next to it already names the trip */}
        <div className="od-trip-thumb" aria-hidden="true">
          {trip.image_url ? <img src={trip.image_url} alt="" /> : <span>{trip.destination[0]}</span>}
        </div>

        <div className="od-trip-info">
          <h3>{trip.title}</h3>
          <p>
            {formatRange(trip.start_date, trip.end_date)}, {Number(trip.price_mad).toLocaleString()} MAD per person
          </p>
          <p className="od-spots">
            <span className="od-bar" aria-hidden="true">
              <span style={{ width: `${(trip.spots_reserved / trip.total_spots) * 100}%` }} />
            </span>
            {trip.spots_reserved} of {trip.total_spots} spots reserved
          </p>
        </div>

        <button
          type="button"
          className="od-toggle"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen((o) => !o)}
        >
          Who reserved ({count})
          {/* the trip title makes each button's name unique for screen readers */}
          <span className="visually-hidden">: {trip.title}</span>
          <Chevron />
        </button>
      </div>

      <div id={panelId} className="od-who" hidden={!open}>
        {count === 0 ? (
          <p className="od-muted">No reservations yet. Travelers who reserve this trip will show up here.</p>
        ) : (
          <table>
            <caption className="visually-hidden">Travelers who reserved {trip.title}</caption>
            <thead>
              <tr>
                <th scope="col">Traveler</th>
                <th scope="col">Seats</th>
                <th scope="col">Needs</th>
                <th scope="col">Note</th>
                <th scope="col">Status</th>
                <th scope="col">Reserved on</th>
              </tr>
            </thead>
            <tbody>
              {trip.reservations.map((r) => (
                <tr key={r.id}>
                  <th scope="row" data-label="Traveler">
                    <strong>{r.name}</strong>
                    <a href={`mailto:${r.email}`}>
                      <span className="visually-hidden">Email </span>
                      {r.email}
                    </a>
                    {r.phone && (
                      <a href={`tel:${r.phone.replace(/\s/g, '')}`}>
                        <span className="visually-hidden">Call </span>
                        {r.phone}
                      </a>
                    )}
                  </th>
                  <td data-label="Seats">{r.seats}</td>
                  <td data-label="Needs">
                    {r.needs.length ? (
                      <ul className="od-needs">
                        {r.needs.map((n) => (
                          <li key={n}>{n}</li>
                        ))}
                      </ul>
                    ) : (
                      <span className="od-muted">None listed</span>
                    )}
                  </td>
                  <td data-label="Note" className="od-note">
                    {r.note || <span className="od-muted">None</span>}
                  </td>
                  <td data-label="Status">Reserved</td>
                  <td data-label="Reserved on">{reservedOn(r.reserved_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </li>
  )
}