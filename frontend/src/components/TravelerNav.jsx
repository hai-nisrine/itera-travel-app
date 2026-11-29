import { Link } from 'react-router-dom'
import logo from '../assets/itera-logo.png'

export default function TravelerNav({ user, logout }) {
  return (
    <nav className="traveler-nav">
      <Link to="/home" className="traveler-brand">
        <img src={logo} alt="Itera" />
      </Link>

      <div className="traveler-nav-links">
        <Link to="/home" className="active">Find trips</Link>
        <Link to="/accessibility-profile">Accessibility profile</Link>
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
