// "I'm a traveler / I'm a travel agency" slider.
// Works as a radio group: Tab focuses it, arrow keys switch.
const ROLES = [
  { value: 'traveler', label: "I'm a traveler" },
  { value: 'organizer', label: "I'm a travel agency" },
]

export default function RoleToggle({ value, onChange, label = 'Account type' }) {
  function handleKeyDown(e) {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return
    e.preventDefault()
    const next = value === 'traveler' ? 'organizer' : 'traveler'
    onChange(next)
    e.currentTarget.parentElement.querySelector(`[data-value="${next}"]`)?.focus()
  }

  return (
    <div className="role-toggle" role="radiogroup" aria-label={label}>
      <span className={'role-toggle-thumb' + (value === 'organizer' ? ' right' : '')} aria-hidden="true" />
      {ROLES.map((r) => (
        <button
          key={r.value}
          type="button"
          role="radio"
          data-value={r.value}
          aria-checked={value === r.value}
          tabIndex={value === r.value ? 0 : -1}
          onClick={() => onChange(r.value)}
          onKeyDown={handleKeyDown}
        >
          {r.label}
        </button>
      ))}
    </div>
  )
}
