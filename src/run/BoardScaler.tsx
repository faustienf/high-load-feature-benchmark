import { useLayoutEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import { boardWidthPx } from '../kit/views/BoardFrame.tsx'

function fitBoard(frame: HTMLDivElement, board: HTMLDivElement) {
  const scale = Math.min(1, frame.clientWidth / boardWidthPx)
  const isScaled = scale < 1
  board.style.transform = isScaled ? `scale(${scale})` : ''
  frame.style.height = isScaled ? `${board.offsetHeight * scale}px` : ''
}

export function BoardScaler({ children }: { children: ReactNode }) {
  const frameRef = useRef<HTMLDivElement | null>(null)
  const boardRef = useRef<HTMLDivElement | null>(null)

  useLayoutEffect(() => {
    const frame = frameRef.current
    const board = boardRef.current
    if (frame === null || board === null) return
    const observer = new ResizeObserver(() => fitBoard(frame, board))
    observer.observe(frame)
    observer.observe(board)
    fitBoard(frame, board)
    return () => observer.disconnect()
  }, [])

  return (
    <div ref={frameRef} className="w-full overflow-hidden">
      <div ref={boardRef} data-light-scope className="w-[980px] origin-top-left">
        {children}
      </div>
    </div>
  )
}
