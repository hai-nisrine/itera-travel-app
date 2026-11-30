export default function PreferenceSidebar({ activities, selectedIds, onChange }) {
  function toggleActivity(id) {
    onChange(
      selectedIds.includes(id)
        ? selectedIds.filter(selectedId => selectedId !== id)
        : [...selectedIds, id]
    )
  }

  return (
    <aside className="preference-sidebar">
      <h2>Filter by preference</h2>

      <fieldset className="activity-options">
        <legend>Activities</legend>

        {activities.map(activity => (
          <label key={activity.id}>
            <input
              type="checkbox"
              checked={selectedIds.includes(activity.id)}
              onChange={() => toggleActivity(activity.id)}
            />
            {activity.name}
          </label>
        ))}
      </fieldset>
    </aside>
  )
}