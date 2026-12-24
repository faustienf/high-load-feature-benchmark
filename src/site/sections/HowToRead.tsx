import type { ReactNode } from 'react'
import { Disclosure } from '../ui/Disclosure.tsx'
import { MethodLink } from './MethodLink.tsx'
import type { MethodTarget } from './MethodLink.tsx'

type HowToReadProps = {
  method?: MethodTarget
  children: ReactNode
}

export function HowToRead({ method, children }: HowToReadProps) {
  return (
    <Disclosure summary="How to read">
      <div className="max-w-prose space-y-2 text-pretty text-ink-muted">
        {children}
        {method === undefined ? null : (
          <p>
            <MethodLink to={method} look="more">
              How it is measured
            </MethodLink>
          </p>
        )}
      </div>
    </Disclosure>
  )
}
