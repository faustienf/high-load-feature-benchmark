import type { ReactNode } from 'react'

type Children = { children: ReactNode }

export function Subscript({ children }: Children) {
  return (
    <sub className="relative top-[0.2em] ml-px align-baseline text-[0.75em] leading-none">
      {children}
    </sub>
  )
}

export function Measured({ children }: Children) {
  return <span className="italic">{children}</span>
}

type ReadAsProps = Children & { text: string }

export function ReadAs({ text, children }: ReadAsProps) {
  return (
    <>
      <span aria-hidden="true">{children}</span>
      <span className="sr-only">{text}</span>
    </>
  )
}
