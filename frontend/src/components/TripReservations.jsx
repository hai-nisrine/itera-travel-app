import { useEffect, useRef, useState } from 'react'
import { formatRange } from '../utils/dates.js'

const reservedOn = (iso) =>
  new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })

function Chevron({ open }) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={{ transform: open ? 'rotate(180deg)' : 'none', transition: 'transform .15s' }}
    >
      <path d="M6 9l6 6 6-6" />
    </svg>
  )
}

export default function TripReservations({ trip, reservationId, navigationKey }) {
  const [open, setOpen] = useState(false)
  const rowRef = useRef(null)
  const panelId = `who-reserved-${trip.id}`
  const count = trip.reservations.length
  const hasBooking = trip.reservations.some((r) => String(r.id) === reservationId)

  useEffect(() => {
    if (hasBooking) setOpen(true)
  }, [hasBooking, reservationId, navigationKey])

  useEffect(() => {
    if (open && hasBooking) rowRef.current?.focus()
  }, [open, hasBooking, reservationId, navigationKey])

  return (
    <li className="od-trip">
      <div className="od-trip-row">
        <div className="od-trip-thumb">
          {trip.image_url ? <img src={trip.image_url} alt="" /> : <span>{trip.destination[0]}</span>}
        </div>

        <div className="od-trip-info">
          <h3>{trip.title}</h3>
          <p>
            {formatRange(trip.start_date, trip.end_date)} · {Number(trip.price_mad).toLocaleString()} MAD / person
          </p>
          <p className="od-spots">
            <span className="od-bar" aria-hidden="true">
              <span
                style={{
                  width: `${trip.total_spots > 0 ? (trip.spots_reserved / trip.total_spots) * 100 : 0}%`,
                }}
              />
            </span>
            {trip.spots_reserved} of {trip.total_spots} spots reserved
          </p>
        </div>

        <button
          type="button"
          className="od-toggle"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen((previous) => !previous)}
        >
          Who reserved ({count})
          <Chevron open={open} />
        </button>
      </div>

      <div id={panelId} className="od-who" hidden={!open}>
        {count === 0 ? (
          <p className="od-muted">
            No reservations yet. Travelers who reserve this trip will show up here.
          </p>
        ) : (
          <table>
            <caption className="visually-hidden">Travelers who reserved {trip.title}</caption>
            <thead>
              <tr>
                <th scope="col">Traveler</th>
                <th scope="col">Seats</th>
                <th scope="col">Needs</th>
                <th scope="col">Note</th>
                <th scope="col">Reserved</th>
              </tr>
            </thead>
            <tbody>
              {trip.reservations.map((r) => {
                const isTarget = String(r.id) === reservationId

                return (
                  <tr
                    key={r.id}
                    ref={isTarget ? rowRef : undefined}
                    tabIndex={isTarget ? -1 : undefined}
                  >
                    <td>
                      <strong>{r.name}</strong>
                      <a href={`mailto:${r.email}`}>{r.email}</a>
                      {r.phone && <a href={`tel:${r.phone.replace(/\s/g, '')}`}>{r.phone}</a>}
                    </td>
                    <td>{r.seats}</td>
                    <td>
                      <ul className="od-needs">
                        {r.needs.map((need) => <li key={need}>{need}</li>)}
                      </ul>
                    </td>
                    <td className="od-note">{r.note || <span className="od-muted">None</span>}</td>
                    <td>{reservedOn(r.reserved_at)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>
    </li>
  )
}