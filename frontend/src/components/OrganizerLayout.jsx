import { useState } from 'react'
import OrganizerSidebar from './OrganizerSidebar.jsx'
import './OrganizerLayout.css'

const KEY = 'itera.sidebarOpen'

// starts closed on phones, so the open sidebar doesn't cover the page
const isPhone = () => window.matchMedia('(max-width: 820px)').matches

function readOpen() {
  try {
    const saved = localStorage.getItem(KEY)
    if (saved !== null && !isPhone()) return saved !== 'false'
  } catch {
    /* storage blocked: fall through */
  }
  return !isPhone()
}

export default function OrganizerLayout({ drafts = [], children }) {
  const [open, setOpen] = useState(readOpen)

  function toggle() {
    setOpen((o) => {
      try {
        localStorage.setItem(KEY, String(!o))
      } catch {
        /* storage blocked: just don't remember it */
      }
      return !o
    })
  }

  return (
    <div className={'org-layout' + (open ? '' : ' sidebar-collapsed')}>
      {/* first thing Tab reaches: jumps over the sidebar straight to the page */}
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>
      <OrganizerSidebar drafts={drafts} open={open} onToggle={toggle} />
      <main id="main-content" className="org-main" tabIndex={-1}>
        {children}
      </main>
    </div>
  )
}