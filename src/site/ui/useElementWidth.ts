import { useCallback, useState } from 'react'

type WidthUnit = 'px' | 'rem'

function pxPer(unit: WidthUnit) {
  if (unit === 'px') return 1
  return Number.parseFloat(getComputedStyle(document.documentElement).fontSize)
}

export function useElementWidth<Target extends Element>(unit: WidthUnit = 'px') {
  const [width, setWidth] = useState(0)
  const ref = useCallback(
    (element: Target | null) => {
      if (element === null) return undefined
      const measure = () => setWidth(element.getBoundingClientRect().width / pxPer(unit))
      measure()
      const observer = new ResizeObserver(measure)
      observer.observe(element)
      return () => observer.disconnect()
    },
    [unit],
  )
  return [ref, width] as const
}
