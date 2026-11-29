// Short label on the chip, full prompt goes into the box when clicked
export const SUGGESTIONS = [
  {
    label: '3-day desert trip leaving Fès',
    prompt: '3-day desert trip to Merzouga leaving Fès, small group, ',
  },
  {
    label: 'Wheelchair-friendly weekend in Essaouira',
    prompt: 'Wheelchair-friendly weekend in Essaouira, step-free riad and beach access, ',
  },
  {
    label: 'Sign-language medina tour',
    prompt: 'Medina tour with a sign-language guide for deaf travelers, ',
  },
]

export default function SuggestionChips({ onPick }) {
  return (
    <div className="chips" role="group" aria-label="Prompt ideas">
      {SUGGESTIONS.map((s) => (
        <button key={s.label} type="button" className="chip" onClick={() => onPick(s.prompt)}>
          {s.label}
        </button>
      ))}
    </div>
  )
}