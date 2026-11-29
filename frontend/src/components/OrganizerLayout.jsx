import { useState } from 'react'
import OrganizerSidebar from './OrganizerSidebar.jsx'

const KEY = 'itera.sidebarOpen'

function readOpen() {
  try {
    return localStorage.getItem(KEY) !== 'false'
  } catch {
    return true
  }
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
      <OrganizerSidebar drafts={drafts} open={open} onToggle={toggle} />
      <main className="org-main">{children}</main>
    </div>
  )
}