import { Link } from 'react-router-dom'
import logo from '../assets/itera-logo.png'

export default function NavBar() {
  return (
    <nav className="navbar" aria-label="Main">
      <Link to="/" className="navbar-brand">
        <img src={logo} alt="Itera" />
      </Link>
    </nav>
  )
}