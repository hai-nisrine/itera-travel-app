import { NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import logo from '../assets/itera-logo.png'

// Links for pages that don't exist yet: visible, but clearly not clickable
function SoonItem({ children }) {
  return (
    <li>
      <span className="side-link is-soon" aria-disabled="true">
        {children} <span className="soon-badge">Soon</span>
      </span>
    </li>
  )
}

export default function OrganizerSidebar({ drafts }) {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  function handleLogout() {
    logout()
    navigate('/login')
  }

  return (
    <aside className="org-sidebar">
      <div className="org-brand">
        <img src={logo} alt="" className="org-logo" />
        <div>
          <span className="wordmark">itera</span>
          {/* TODO: show agency name once organizer_profiles (003) is merged */}
          <p className="org-agency">{user?.name}</p>
        </div>
      </div>

      <nav aria-label="Organizer">
        <ul className="side-list">
          <SoonItem>Dashboard</SoonItem>
        </ul>

        <hr className="side-sep" />

        <ul className="side-list">
          <li>
            <NavLink to="/organizer/new" className="side-link">
              New draft
            </NavLink>
          </li>
          <SoonItem>Search</SoonItem>
          <SoonItem>My drafts</SoonItem>
        </ul>

        <hr className="side-sep" />

        <h2 className="side-heading" id="chats-heading">Chats</h2>
        {drafts.length ? (
          <ul className="side-list chats" aria-labelledby="chats-heading">
            {drafts.map((d) => (
              <li key={d.id} className="chat-item" title={d.prompt}>
                {d.title}
              </li>
            ))}
          </ul>
        ) : (
          <p className="side-empty">No drafts yet.</p>
        )}
      </nav>

      <button type="button" className="btn-ghost side-logout" onClick={handleLogout}>
        Log out
      </button>
    </aside>
  )
}