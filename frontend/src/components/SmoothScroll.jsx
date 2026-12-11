import { useEffect } from 'react'
import Lenis from 'lenis'
import 'lenis/dist/lenis.css'

// Leave these to the browser's own scrolling:
// open dialogs, and the draft chat, which keeps itself pinned to the newest message
function keepNative(node) {
  if (node === document.body) return getComputedStyle(node).overflowY === 'hidden' // a modal locked the page
  return (
    node.getAttribute?.('aria-modal') === 'true' ||
    node.classList?.contains('mantine-Modal-root') ||
    node.classList?.contains('chat-scroll')
  )
}

// One Lenis instance for the whole app. Pages that scroll inside a panel
// (the PageShell pages, the listing preview) are picked up as nested scrollers.
// Off for people who ask for reduced motion.
export default function SmoothScroll() {
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    const lenis = new Lenis({
      autoRaf: true,
      anchors: true,
      lerp: 0.1,
      allowNestedScroll: 'smooth',
      stopInertiaOnNavigate: true,
      prevent: keepNative,
    })

    return () => lenis.destroy()
  }, [])

  return null
}
