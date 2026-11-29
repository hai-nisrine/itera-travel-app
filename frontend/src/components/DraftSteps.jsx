
const STEPS = [
  {
    title: 'Describe it',
    text: 'Where, when, group size, price and the accessibility it supports.',
  },
  {
    title: 'Answer a few questions',
    text: "I'll check for missing details like dates or price.",
  },
  {
    title: 'Review and publish',
    text: 'Nothing goes live until you approve it.',
  },
]

export default function DraftSteps() {
  return (
    <ol className="draft-steps" aria-label="How drafting works">
      {STEPS.map((step, i) => (
        <li key={step.title} className={`draft-step step-${i + 1}`}>
          <span className="step-num" aria-hidden="true">{i + 1}</span>
          <h2 className="step-title">{step.title}</h2>
          <p className="step-text">{step.text}</p>
        </li>
      ))}
    </ol>
  )
}