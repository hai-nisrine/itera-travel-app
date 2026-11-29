import { Link } from 'react-router-dom'

const accessibilityLabels = {
  wheelchair_mobility_accessible: 'Wheelchair',
  visual_assistance: 'Visual assistance',
  deaf_sign_support: 'Deaf support',
  sensory_friendly: 'Sensory friendly',
  trained_personal_assistant: 'Personal assistant',
  service_animal_support: 'Service animal',
  medical_equipment_storage: 'Medical equipment'
}

export default function PreferenceSidebar({
  activities,
  selectedIds,
  profile,
  onChange
}) {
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

      <div className="traveler-profile">
        <h3>Your profile</h3>

        <div className="profile-chips">
          {Object.entries(accessibilityLabels)
            .filter(([key]) => profile?.[key] === true)
            .map(([key, label]) => (
              <span key={key}>{label}</span>
            ))}
        </div>

        <Link to="/accessibility-profile">Edit profile</Link>
      </div>
    </aside>
  )
}
