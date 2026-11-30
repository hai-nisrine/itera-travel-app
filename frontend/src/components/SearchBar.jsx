export default function SearchBar({ preferences, onChange, destinations }) {
  const maxBudget = Math.max(15000, preferences.budget_mad ?? 0)
  const budgetValue = preferences.budget_mad ?? maxBudget
  return (
    <div className="traveler-search">
      <div className="search-field">
        <label>Travel dates</label>
        <div className="search-dates">
          <input
            type="date"
            aria-label="Earliest departure"
            value={preferences.start_date || ''}
            onChange={e => onChange('start_date', e.target.value || null)}
          />
          <input
            type="date"
            aria-label="Latest return"
            min={preferences.start_date || undefined}
            value={preferences.end_date || ''}
            onChange={e => onChange('end_date', e.target.value || null)}
          />
        </div>
      </div>

      <div className="search-field">
        <label htmlFor="destination">Destination</label>
        <select
          id="destination"
          value={preferences.destination || ''}
          onChange={e => onChange('destination', e.target.value || null)}
        >
          <option value="">Anywhere in Morocco</option>
          {destinations.map(city => (
            <option key={city} value={city}>{city}</option>
          ))}
        </select>
      </div>

      <div className="search-field">
        <label htmlFor="budget">
          Budget: {preferences.budget_mad === null
            ? 'Any budget'
            : `${preferences.budget_mad.toLocaleString()} MAD`}
        </label>

        <input
          id="budget"
          type="range"
          min="0"
          max={maxBudget}
          step="50"
          value={budgetValue}
          style={{ '--fill': `${(budgetValue / maxBudget) * 100}%` }}
          onChange={e => onChange('budget_mad', Number(e.target.value))}
        />

        <button type="button" onClick={() => onChange('budget_mad', null)}>
          Clear budget
        </button>
      </div>
    </div>
  )
}
