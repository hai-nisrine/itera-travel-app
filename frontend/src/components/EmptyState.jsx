export default function EmptyState({ count }) {
  return (
    <div className="traveler-empty" role="status">
      <h3>
        {count === 0 ? 'No matching trips found' : 'Fewer than three matches'}
      </h3>

      <p>
        Try adjusting your travel preferences to discover more
        trips that meet your accessibility needs.
      </p>
    </div>
  )
}
