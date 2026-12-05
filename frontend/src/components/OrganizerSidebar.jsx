import LogoutButton from './LogoutButton.jsx'
import { NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import logo from '../assets/itera-logo.png'
import { DashboardIcon, PenIcon, SearchIcon, FileIcon, PanelIcon } from './Icons.jsx'
import NotificationBell from './NotificationBell.jsx'

const initials = (name = '') =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('')

// Pages that don't exist yet look like the others but aren't links
function NavItem({ to, end, icon: Icon, onClick, active, children }) {
  return (
    <li>
      {onClick ? (
        <button type="button" className={'side-link side-btn' + (active ? ' active' : '')} onClick={onClick} title={children}>
          <Icon />
          <span className="side-text">{children}</span>
        </button>
      ) : to ? (
        // NavLink adds aria-current="page" on the page you're on.
        // aria-label keeps the name when the sidebar is collapsed and the text is hidden.
        <NavLink to={to} end={end} className="side-link" title={children} aria-label={children}>
          <Icon />
          <span className="side-text">{children}</span>
        </NavLink>
      ) : (
        <span className="side-link" aria-disabled="true" title={children}>
          <Icon />
          <span className="side-text">{children}</span>
        </span>
      )}
    </li>
  )
}

export default function OrganizerSidebar({ drafts, open, onToggle, onSearch, searching }) {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  // the organizer profile comes back with login and /api/auth/me (see loadProfile in authController)
  const agencyName = user?.profile?.agency_name || user?.name || 'Your agency'

  function handleLogout() {
    logout()
    navigate('/login')
  }

  return (
    <aside id="org-sidebar" className={'org-sidebar' + (open ? '' : ' collapsed')}>
      <div className="org-top">
        <div className="org-brand">
          <img src={logo} alt="" className="org-logo" />
          <span className="org-wordmark side-text">Itera</span>
        </div>
        <NotificationBell key={user?.id} />
        <button
          type="button"
          className="icon-btn"
          onClick={onToggle}
          aria-expanded={open}
          aria-controls="org-sidebar"
          aria-label={open ? 'Collapse sidebar' : 'Expand sidebar'}
          title={open ? 'Collapse sidebar' : 'Expand sidebar'}
        >
          <PanelIcon />
        </button>
      </div>

      <div className="agency-card" title={agencyName}>
        <span className="agency-badge" aria-hidden="true">{agencyName[0]?.toUpperCase()}</span>
        <span className="agency-name side-text">{agencyName}</span>
      </div>

      <nav aria-label="Organizer" className="org-nav">
        <ul className="side-list">
          <NavItem to="/organizer/dashboard" icon={DashboardIcon}>Dashboard</NavItem>
        </ul>

        <hr className="side-sep" />

        <ul className="side-list">
          <NavItem to="/organizer/new" icon={PenIcon}>New draft</NavItem>
          <NavItem icon={SearchIcon} onClick={onSearch} active={searching}>Search</NavItem>
          {/* end: only lights up on /organizer/drafts itself, not on a single draft's chat */}
          <NavItem to="/organizer/drafts" end icon={FileIcon}>My drafts</NavItem>
        </ul>

        <hr className="side-sep" />

        <div className="side-text chats-block">
          <h2 className="side-heading" id="chats-heading">Chats</h2>
          {drafts.length ? (
            <ul className="side-list" aria-labelledby="chats-heading">
              {drafts.map((d) => (
                <li key={d.id}>
                  <NavLink to={`/organizer/drafts/${d.id}`} className="chat-item" title={d.prompt}>
                    {d.title}
                  </NavLink>
                </li>
              ))}
            </ul>
          ) : (
            <p className="side-empty">No drafts yet.</p>
          )}
        </div>
      </nav>

      <div className="org-user">
        <span className="avatar" aria-hidden="true">{initials(user?.name)}</span>
        <div className="org-user-text side-text">
          <span className="org-user-name">{user?.name}</span>
          <LogoutButton onClick={handleLogout} />
        </div>
        {!open && (
          <LogoutButton onClick={handleLogout} />
        )}
      </div>
    </aside>
  )
}