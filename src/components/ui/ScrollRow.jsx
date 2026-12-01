import { useCallback, useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'

// A horizontally scrolling row of chips. The scrollbar is hidden on desktop
// (see .chip-row in App.css), so this adds arrow buttons and lets a normal
// mouse wheel scroll the row sideways. Touch scrolling on phones is unchanged.
export default function ScrollRow({ children, className = '' }) {
  const ref = useRef(null)
  const [edges, setEdges] = useState({ left: false, right: false })

  const update = useCallback(() => {
    const el = ref.current
    if (!el) return
    const left = el.scrollLeft > 2
    const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 2
    setEdges(prev => (prev.left === left && prev.right === right ? prev : { left, right }))
  }, [])

  useEffect(() => {
    const el = ref.current
    if (!el) return undefined
    update()
    const onWheel = (e) => {
      // Only take over vertical wheels when the row can actually scroll.
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX) || el.scrollWidth <= el.clientWidth) return
      const atStart = el.scrollLeft <= 0 && e.deltaY < 0
      const atEnd = el.scrollLeft + el.clientWidth >= el.scrollWidth - 1 && e.deltaY > 0
      if (atStart || atEnd) return
      e.preventDefault()
      el.scrollLeft += e.deltaY
    }
    el.addEventListener('scroll', update, { passive: true })
    el.addEventListener('wheel', onWheel, { passive: false })
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(update) : null
    ro?.observe(el)
    return () => {
      el.removeEventListener('scroll', update)
      el.removeEventListener('wheel', onWheel)
      ro?.disconnect()
    }
  }, [update])

  const nudge = (dir) => {
    const el = ref.current
    if (el) el.scrollBy({ left: dir * Math.max(160, el.clientWidth * 0.6), behavior: 'smooth' })
  }

  return (
    <div className="scroll-row">
      {edges.left && (
        <button type="button" className="scroll-row__btn scroll-row__btn--left" onClick={() => nudge(-1)} aria-label="Scroll left">
          <ChevronLeft size={18} />
        </button>
      )}
      <div ref={ref} className={`chip-row ${className}`.trim()}>{children}</div>
      {edges.right && (
        <button type="button" className="scroll-row__btn scroll-row__btn--right" onClick={() => nudge(1)} aria-label="Scroll right">
          <ChevronRight size={18} />
        </button>
      )}
    </div>
  )
}
