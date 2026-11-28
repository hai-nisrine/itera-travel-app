export const SUGGESTIONS = [
  '4-day wheelchair-accessible trip from Casablanca to Marrakech in March, around 3,500 MAD',
  'Weekend in Essaouira for deaf travelers with a sign language guide',
  'Sensory-friendly 3-day trip to Chefchaouen, small group, quiet riads',
  'Desert trip to Merzouga with medical equipment storage and a trained assistant',
]

export default function SuggestionChips({ onPick }) {
  return (
    <div className="chips" role="group" aria-label="Prompt ideas">
      {SUGGESTIONS.map((text) => (
        <button key={text} type="button" className="chip" onClick={() => onPick(text)}>
          {text}
        </button>
      ))}
    </div>
  )
}