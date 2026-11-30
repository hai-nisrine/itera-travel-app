import { DatePickerInput } from '@mantine/dates'

// Mantine gives and takes dates as 'YYYY-MM-DD' strings, the same format the API stores
const today = new Date().toISOString().slice(0, 10)

function CalendarIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M16 3v4M8 3v4M3 10h18" />
    </svg>
  )
}

export default function DateRangePicker({ start, end, onChange }) {
  function select([from, to]) {
    onChange('start_date', from)
    onChange('end_date', to)
  }

  return (
    <DatePickerInput
      type="range"
      aria-label="Travel dates"
      placeholder="Any dates"
      value={[start || null, end || null]}
      onChange={select}
      numberOfColumns={2}
      minDate={today}
      firstDayOfWeek={1}
      weekendDays={[]}
      valueFormat="D MMM"
      labelSeparator="–"
      clearable
      leftSection={<CalendarIcon />}
      leftSectionPointerEvents="none"
      radius="md"
      popoverProps={{ shadow: 'lg', radius: 'lg' }}
      classNames={{ input: 'date-input', section: 'date-icon' }}
    />
  )
}