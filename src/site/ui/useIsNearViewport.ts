import { useEffect, useRef, useState } from 'react'

const preloadMargin = '100% 0px'

export function useIsNearViewport<Slot extends Element>() {
  const slot = useRef<Slot>(null)
  const [isNear, setIsNear] = useState(false)

  useEffect(() => {
    const element = slot.current
    if (isNear || element === null) return undefined
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) setIsNear(true)
      },
      { rootMargin: preloadMargin },
    )
    observer.observe(element)
    return () => observer.disconnect()
  }, [isNear])

  return { slot, isNear }
}
