import { useEffect, useEffectEvent, useRef } from 'react'

export function usePressOutside<Target extends Element>(isWatching: boolean, onPress: () => void) {
  const ref = useRef<Target>(null)
  const handlePress = useEffectEvent((event: PointerEvent) => {
    const isInside = event.target instanceof Node && ref.current?.contains(event.target)
    if (!isInside) onPress()
  })
  useEffect(() => {
    if (!isWatching) return undefined
    const listener = (event: PointerEvent) => handlePress(event)
    document.addEventListener('pointerdown', listener)
    return () => document.removeEventListener('pointerdown', listener)
  }, [isWatching])
  return ref
}
