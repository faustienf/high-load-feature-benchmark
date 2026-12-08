import { useEffect, useState } from 'react'
import { pickActiveSection } from './activeSection.ts'

const readingLineShare = 0.3

const bottomTolerancePx = 2

function readActiveSection(ids: readonly string[]) {
  const tops = ids.flatMap((id) => {
    const element = document.getElementById(id)
    return element === null ? [] : [{ id, top: element.getBoundingClientRect().top }]
  })
  const scroller = document.documentElement
  const isAtBottom =
    window.scrollY + window.innerHeight >= scroller.scrollHeight - bottomTolerancePx
  return pickActiveSection(tops, { readingLine: window.innerHeight * readingLineShare, isAtBottom })
}

export function useActiveSection(ids: readonly string[]) {
  const [active, setActive] = useState<string | null>(ids[0] ?? null)

  useEffect(() => {
    let frame = 0
    const measure = () => {
      frame = 0
      setActive(readActiveSection(ids))
    }
    const scheduleMeasure = () => {
      if (frame === 0) frame = requestAnimationFrame(measure)
    }
    scheduleMeasure()
    window.addEventListener('scroll', scheduleMeasure, { passive: true })
    window.addEventListener('resize', scheduleMeasure)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', scheduleMeasure)
      window.removeEventListener('resize', scheduleMeasure)
    }
  }, [ids])

  return active
}
