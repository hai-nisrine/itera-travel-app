import GlideSelect from './GlideSelect.jsx'
import Slider from '@mui/material/Slider'
import DateRangePicker from './DateRangePicker.jsx'

const MAX_BUDGET = 15000
const marks = [
  { value: 0, label: '0' },
  { value: 5000, label: '5k' },
  { value: 10000, label: '10k' },
  { value: 15000, label: '15k' },
]
const formatMad = value => `${value.toLocaleString()} MAD`

export default function SearchBar({ preferences, onChange, destinations }) {
  const budgetValue = preferences.budget_mad ?? MAX_BUDGET

  return (
    <div className="traveler-search">
      <div className="search-field">
        <label>Travel dates</label>
        <DateRangePicker
          start={preferences.start_date}
          end={preferences.end_date}
          onChange={onChange}
        />
      </div>

      <div className="search-field">
        <label htmlFor="destination">Destination</label>
        <GlideSelect
          triggerId="destination"
          ariaLabel="Destination"
          options={[
            { value: '', label: 'Anywhere in Morocco' },
            ...destinations.map(city => ({ value: city, label: city })),
          ]}
          value={preferences.destination || ''}
          onChange={city => onChange('destination', city || null)}
          showTags={false}
          accentColor="#ad4608"
          surfaceColor="#ffffff"
          highlightColor="#fce3d4"
          textColor="#1b192c"
          size="md"
          radius={10}
          menuWidth={210}
          popDuration={180}
          glideDuration={220}
          rememberPosition
        />
      </div>

      <div className="search-field">
        <label id="budget-label">
          Budget: {preferences.budget_mad === null ? 'Any budget' : formatMad(preferences.budget_mad)}
        </label>

        <Slider
          aria-labelledby="budget-label"
          getAriaValueText={formatMad}
          valueLabelDisplay="off"
          min={0}
          max={MAX_BUDGET}
          step={50}
          shiftStep={500}
          marks={marks}
          value={budgetValue}
          onChange={(_, value) => onChange('budget_mad', value)}
          sx={{
            color: '#f76b15',
            height: 6,
            width: 'calc(100% - 20px)',
            mx: '10px',
            '& .MuiSlider-rail': { backgroundColor: '#fde3d2', opacity: 1 },
            '& .MuiSlider-thumb': { backgroundColor: '#fff', border: '3px solid currentColor', width: 20, height: 20 },
            '& .MuiSlider-markLabel': { fontSize: 12, color: '#6e6b78' },
          }}
        />

        <button type="button" onClick={() => onChange('budget_mad', null)}>
          Clear budget
        </button>
      </div>
    </div>
  )
}