import { useRef } from 'react'
import type { PointerEvent } from 'react'
import { scrubIntentOf } from './scrubIntent.ts'

type Gesture = {
  pointerId: number
  startX: number
  startY: number
  isScrubbing: boolean
}

export type ScrubGestureOptions<Target extends Element> = {
  onScrub: (event: PointerEvent<Target>) => void
  onPress?: (event: PointerEvent<Target>) => void
  onHover?: (event: PointerEvent<Target>) => void
  onScrubbingChange?: (isScrubbing: boolean) => void
  mouseScrubsOnPress?: boolean
  capturesPointer?: boolean
}

export type ScrubGestureHandlers<Target extends Element> = {
  onPointerDown: (event: PointerEvent<Target>) => void
  onPointerMove: (event: PointerEvent<Target>) => void
  onPointerUp: () => void
  onPointerCancel: () => void
  onLostPointerCapture: (event: PointerEvent<Target>) => void
}

function isSecondaryMouseButton(event: PointerEvent) {
  return event.pointerType === 'mouse' && event.button !== 0
}

export function useScrubGesture<Target extends Element>({
  onScrub,
  onPress,
  onHover,
  onScrubbingChange,
  mouseScrubsOnPress = false,
  capturesPointer = false,
}: ScrubGestureOptions<Target>): ScrubGestureHandlers<Target> {
  const gesture = useRef<Gesture | null>(null)

  function startScrubbing(event: PointerEvent<Target>, current: Gesture) {
    current.isScrubbing = true
    if (capturesPointer) event.currentTarget.setPointerCapture(event.pointerId)
    onScrubbingChange?.(true)
    onScrub(event)
  }

  function onPointerDown(event: PointerEvent<Target>) {
    if (isSecondaryMouseButton(event)) return
    const current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      isScrubbing: false,
    }
    gesture.current = current
    onPress?.(event)
    if (mouseScrubsOnPress && event.pointerType === 'mouse') startScrubbing(event, current)
  }

  function onPointerMove(event: PointerEvent<Target>) {
    const current = gesture.current
    if (current === null) {
      if (event.pointerType === 'mouse') onHover?.(event)
      return
    }
    if (current.pointerId !== event.pointerId) return
    if (current.isScrubbing) {
      onScrub(event)
      return
    }
    const intent = scrubIntentOf(event.clientX - current.startX, event.clientY - current.startY)
    if (intent === 'scroll') gesture.current = null
    if (intent === 'scrub') startScrubbing(event, current)
  }

  function endGesture() {
    if (gesture.current?.isScrubbing) onScrubbingChange?.(false)
    gesture.current = null
  }

  function onLostPointerCapture(event: PointerEvent<Target>) {
    if (event.target === event.currentTarget) endGesture()
  }

  return {
    onPointerDown,
    onPointerMove,
    onPointerUp: endGesture,
    onPointerCancel: endGesture,
    onLostPointerCapture,
  }
}
