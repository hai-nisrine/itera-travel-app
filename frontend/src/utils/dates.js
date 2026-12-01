// The API sends dates as 'YYYY-MM-DD'. Read them in local time so a date never shifts by a day.
const toDate = s => new Date(`${s}T00:00:00`)
const month = d => d.toLocaleDateString('en-GB', { month: 'short' })

// "2–5 Dec 2026", "30 Dec – 2 Jan 2027" or "30 Dec 2026 – 2 Jan 2027"
export function formatRange(start, end) {
  const a = toDate(start)
  const b = toDate(end)
  if (a.getFullYear() !== b.getFullYear()) {
    return `${a.getDate()} ${month(a)} ${a.getFullYear()} – ${b.getDate()} ${month(b)} ${b.getFullYear()}`
  }
  if (a.getMonth() !== b.getMonth()) {
    return `${a.getDate()} ${month(a)} – ${b.getDate()} ${month(b)} ${b.getFullYear()}`
  }
  if (a.getDate() === b.getDate()) {
    return `${a.getDate()} ${month(a)} ${a.getFullYear()}`
  }
  return `${a.getDate()}–${b.getDate()} ${month(b)} ${b.getFullYear()}`
}

// "1 day", "3 days, 2 nights"
export function formatDuration(start, end) {
  const days = Math.round((toDate(end) - toDate(start)) / 86400000) + 1
  if (days === 1) return '1 day'
  const nights = days - 1
  return `${days} days, ${nights} ${nights === 1 ? 'night' : 'nights'}`
}