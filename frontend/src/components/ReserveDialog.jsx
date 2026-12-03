import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { request } from '../api/client.js'
import { formatRange } from '../utils/dates.js'
import './ReserveDialog.css'

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

export default function ReserveDialog({
  open,
  onClose,
  trip,
  travelerNeeds = [],
  onReserved
}) {
  const dialogRef = useRef(null)
  const submittingRef = useRef(false)
  const [seats, setSeats] = useState(1)
  const [submitting, setSubmitting] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [confirmed, setConfirmed] = useState(false)

  const maxSeats = Math.max(1, Number(trip?.spots_left || 1))
  const unitPrice = Number(trip?.price_mad || 0)
  const totalMad = seats * unitPrice

  useEffect(() => {
    if (!open) return
    setSeats(1)
    setErrorMsg('')
    setConfirmed(false)
    setSubmitting(false)

    const previousFocus = document.activeElement
    const dialogEl = dialogRef.current
    const focusables = dialogEl ? Array.from(dialogEl.querySelectorAll(FOCUSABLE_SELECTOR)) : []
    if (focusables[0]) {
      focusables[0].focus()
    } else if (dialogEl) {
      dialogEl.focus()
    }

    function handleKeyDown(e) {
      if (e.key === 'Escape') {
        e.preventDefault()
        if (!submittingRef.current) onClose()
        return
      }

      if (e.key === 'Tab' && dialogEl) {
        const items = Array.from(dialogEl.querySelectorAll(FOCUSABLE_SELECTOR))
        if (items.length === 0) return
        const first = items[0]
        const last = items[items.length - 1]

        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault()
          last.focus()
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault()
          first.focus()
        }
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      if (previousFocus && typeof previousFocus.focus === 'function') {
        previousFocus.focus()
      }
    }
  }, [open, onClose])

  if (!open || !trip) return null

  async function handleConfirm(e) {
    e.preventDefault()
    if (submittingRef.current) return
    submittingRef.current = true
    setSubmitting(true)
    setErrorMsg('')

    const res = await request(`/api/trips/${encodeURIComponent(trip.id)}/reservations`, {
      method: 'POST',
      body: { seats }
    })

    setSubmitting(false)

    submittingRef.current = false
    if (!res.ok) {
      setErrorMsg(res.error || 'Could not complete your reservation.')
      return
    }

    onClose()
    if (typeof onReserved === 'function') {
      onReserved(res.data, seats)
    }
  }

  return (
    <div
      className="reserve-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose()
      }}
    >
      <div
        ref={dialogRef}
        className="reserve-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="reserve-dialog-title"
        tabIndex={-1}
      >
        <div className="reserve-header">
          <h2 id="reserve-dialog-title">Reserve your spot</h2>
          <p className="reserve-subtitle">
            {trip.title} · {formatRange(trip.start_date, trip.end_date)}
          </p>
        </div>

        {confirmed ? (
          <div className="reserve-confirmed" role="status" aria-live="polite">
            <p className="reserve-confirmed-badge">Spot reserved</p>
            <p className="reserve-confirmed-copy">
              Your reservation for {seats} {seats === 1 ? 'seat' : 'seats'} on {trip.title} is confirmed.
            </p>
            <div className="reserve-actions">
              <Link to="/dashboard" className="reserve-dashboard-link" onClick={onClose}>
                Go to dashboard
              </Link>
              <button type="button" className="reserve-cancel-btn" onClick={onClose}>
                Close
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleConfirm} className="reserve-form">
            <div className="reserve-row">
              <span className="reserve-label">Seats</span>
              <div className="reserve-stepper">
                <button
                  type="button"
                  aria-label="Decrease seats"
                  disabled={seats <= 1 || submitting}
                  onClick={() => setSeats(s => Math.max(1, s - 1))}
                >
                  −
                </button>
                <span className="reserve-seat-count" aria-live="polite">{seats}</span>
                <button
                  type="button"
                  aria-label="Increase seats"
                  disabled={seats >= maxSeats || submitting}
                  onClick={() => setSeats(s => Math.min(maxSeats, s + 1))}
                >
                  +
                </button>
              </div>
            </div>

            <div className="reserve-total-row">
              <span>{seats} × {unitPrice.toLocaleString()} MAD</span>
              <strong>{totalMad.toLocaleString()} MAD</strong>
            </div>

            <div className="reserve-needs-block">
              <span className="reserve-label">Your needs</span>
              {travelerNeeds.length > 0 ? (
                <ul className="reserve-need-chips">
                  {travelerNeeds.map(need => (
                    <li key={need.key}>{need.label}</li>
                  ))}
                </ul>
              ) : (
                <p className="reserve-muted">No accessibility needs selected on your profile.</p>
              )}
            </div>

            <p className="reserve-notice">
              {trip.agency_name} will see your name, contact details and accessibility needs so they can prepare your trip. No payment is taken on Itera.
            </p>

            {errorMsg && (
              <p className="reserve-error" role="alert">
                {errorMsg}
              </p>
            )}

            <div className="reserve-actions">
              <button
                type="button"
                className="reserve-cancel-btn"
                disabled={submitting}
                onClick={onClose}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="reserve-confirm-btn"
                disabled={submitting || maxSeats < 1}
              >
                {submitting ? 'Confirming…' : 'Confirm reservation'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}
