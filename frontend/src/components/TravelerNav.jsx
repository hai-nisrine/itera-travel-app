import LogoutButton from './LogoutButton.jsx'
import { Link, NavLink, useLocation } from 'react-router-dom'
import logo from '../assets/itera-logo.png'

export default function TravelerNav({ user, logout }) {
  const { pathname } = useLocation()
  // a trip's details page still belongs to "Find trips"
  const onFindTrips = pathname === '/home' || pathname.startsWith('/trips/')

  return (
    <nav className="traveler-nav">
      <Link to="/home" className="traveler-brand">
        <img src={logo} alt="Itera" />
      </Link>

      <div className="traveler-nav-links">
        <Link
          to="/home"
          className={onFindTrips ? 'active' : undefined}
          aria-current={onFindTrips ? 'page' : undefined}
        >
          Find trips
        </Link>
        <NavLink to="/dashboard">Dashboard</NavLink>
      </div>

      <div className="traveler-account">
        <span className="traveler-avatar" aria-label={user?.name || 'Account'}>
          {user?.name?.charAt(0).toUpperCase() || 'T'}
        </span>
        <LogoutButton onClick={logout} />
      </div>
    </nav>
  )
}