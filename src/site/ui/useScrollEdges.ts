import { useCallback, useState } from 'react'

export type ScrollEdges = {
  hasBefore: boolean
  hasAfter: boolean
}

const edgeTolerancePx = 2

const atRest: ScrollEdges = { hasBefore: false, hasAfter: false }

function edgesOf(element: HTMLElement): ScrollEdges {
  const hiddenAfter = element.scrollWidth - element.clientWidth - element.scrollLeft
  return {
    hasBefore: element.scrollLeft > edgeTolerancePx,
    hasAfter: hiddenAfter > edgeTolerancePx,
  }
}

function sameEdges(left: ScrollEdges, right: ScrollEdges) {
  return left.hasBefore === right.hasBefore && left.hasAfter === right.hasAfter
}

export function useScrollEdges<Element extends HTMLElement>() {
  const [edges, setEdges] = useState<ScrollEdges>(atRest)

  const ref = useCallback((element: Element | null) => {
    if (element === null) return undefined
    const update = () => {
      const next = edgesOf(element)
      setEdges((current) => (sameEdges(current, next) ? current : next))
    }
    update()
    element.addEventListener('scroll', update, { passive: true })
    const observer = new ResizeObserver(update)
    observer.observe(element)
    if (element.firstElementChild !== null) observer.observe(element.firstElementChild)
    return () => {
      element.removeEventListener('scroll', update)
      observer.disconnect()
    }
  }, [])

  return { ref, edges }
}

export function edgeAttributes({ hasBefore, hasAfter }: ScrollEdges) {
  return {
    'data-before': hasBefore ? '' : undefined,
    'data-after': hasAfter ? '' : undefined,
  }
}
