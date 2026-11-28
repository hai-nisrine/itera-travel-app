import OrganizerSidebar from './OrganizerSidebar.jsx'

export default function OrganizerLayout({ drafts = [], children }) {
  return (
    <div className="org-layout">
      <OrganizerSidebar drafts={drafts} />
      <main className="org-main">{children}</main>
    </div>
  )
}