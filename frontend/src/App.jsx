import TravelerDashboard from './pages/TravelerDashboard.jsx'
import { Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider, useAuth, homeFor } from './context/AuthContext.jsx'
import ProtectedRoute from './components/ProtectedRoute.jsx'
import Login from './pages/Login.jsx'
import Register from './pages/Register.jsx'
import AccessibilityProfile from './pages/AccessibilityProfile.jsx'
import NewDraft from './pages/organizer/NewDraft.jsx'
import DraftChat from './pages/organizer/DraftChat.jsx'
import OrganizerDashboard from './pages/organizer/Dashboard.jsx'
import MyDrafts from './pages/organizer/MyDrafts.jsx'
import Home from './pages/Home.jsx'
import TripDetails from './pages/TripDetails.jsx'
import Landing from './pages/Landing.jsx'
import SmoothScroll from './components/SmoothScroll.jsx'

function RootRedirect() {
  const { user, checking } = useAuth()

  if (checking) return null

  return user
    ? <Navigate to={homeFor(user.role)} replace />
    : <Landing />
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<RootRedirect />} />
      <Route path="/login" element={<Login />} />
      <Route path="/signup" element={<Register />} />
      <Route path="/register" element={<Navigate to="/signup" replace />} />

      {/* Traveler */}
      <Route
        path="/accessibility-profile"
        element={<ProtectedRoute role="traveler"><AccessibilityProfile /></ProtectedRoute>}
      />
      <Route
        path="/home"
        element={<ProtectedRoute role="traveler"><Home /></ProtectedRoute>}
      />
      <Route
        path="/trips/:id"
        element={<ProtectedRoute role="traveler"><TripDetails /></ProtectedRoute>}
      />

      {/* Organizer */}
      <Route
        path="/organizer/new"
        element={<ProtectedRoute role="organizer"><NewDraft /></ProtectedRoute>}
      />

      <Route
        path="/organizer/drafts"
        element={<ProtectedRoute role="organizer"><MyDrafts /></ProtectedRoute>}
      />

      <Route
        path="/organizer/drafts/:id"
        element={<ProtectedRoute role="organizer"><DraftChat /></ProtectedRoute>}
      />

      <Route
        path="/organizer/dashboard"
        element={<ProtectedRoute role="organizer"><OrganizerDashboard /></ProtectedRoute>}
      />

      <Route path="/dashboard" element={<ProtectedRoute role="traveler"><TravelerDashboard /></ProtectedRoute>} />
      <Route path="*" element={<RootRedirect />} />
    </Routes>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <SmoothScroll />
      <AppRoutes />
    </AuthProvider>
  )
}