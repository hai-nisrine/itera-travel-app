import { Link, NavLink } from 'react-router-dom'
import logo from '../assets/itera-logo.png'

export default function TravelerNav({ user, logout }) {
  return (
    <nav className="traveler-nav">
      <Link to="/home" className="traveler-brand">
        <img src={logo} alt="Itera" />
      </Link>

      <div className="traveler-nav-links">
        <NavLink to="/home">Find trips</NavLink>
        <NavLink to="/dashboard">Dashboard</NavLink>
      </div>

      <div className="traveler-account">
        <span className="traveler-avatar" aria-label={user?.name || 'Account'}>
          {user?.name?.charAt(0).toUpperCase() || 'T'}
        </span>
        <button type="button" onClick={logout}>Log out</button>
      </div>
    </nav>
  )
}