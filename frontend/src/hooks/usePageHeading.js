import { useEffect, useRef } from 'react'

// Gives the page its own tab title and moves focus to its h1 when the page opens,
// so a screen reader says which page you landed on after clicking a link in the sidebar.
// Put the returned ref on the h1 together with tabIndex={-1}.
// Pass focus: false when the page will focus something more specific itself.
export default function usePageHeading(title, { focus = true } = {}) {
  const ref = useRef(null)

  useEffect(() => {
    document.title = `${title} - Itera`
  }, [title])

  // only when the page opens, not on every render
  useEffect(() => {
    if (focus) ref.current?.focus({ preventScroll: true })
  }, [])

  return ref
}