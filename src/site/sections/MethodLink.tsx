import type { ReactNode } from 'react'
import { methodologyLink } from '../methodology/methodologySections.ts'
import type { MethodologyAnchor, MethodologySectionId } from '../methodology/methodologySections.ts'
import { ArrowRightIcon } from '../ui/icons.tsx'
import { linkLooks } from '../ui/linkLooks.ts'

export type MethodTarget = MethodologyAnchor | MethodologySectionId

const methodologyPage = `${import.meta.env.BASE_URL}methodology/`

const looks = {
  term: 'underline decoration-ink-muted/60 decoration-dotted decoration-1 underline-offset-[0.2em] hover:text-accent hover:decoration-solid hover:decoration-accent',
  more: `${linkLooks.action} min-h-6`,
} as const

type MethodLinkProps = {
  to?: MethodTarget
  look?: keyof typeof looks
  className?: string
  children: ReactNode
}

export function MethodLink({ to, look = 'term', className, children }: MethodLinkProps) {
  return (
    <a
      href={to === undefined ? methodologyPage : methodologyLink(to)}
      className={className === undefined ? looks[look] : `${looks[look]} ${className}`}
    >
      {children}
      <span className="sr-only">, in the methodology</span>
      {look === 'more' ? <ArrowRightIcon className="size-[1em] shrink-0" /> : null}
    </a>
  )
}
