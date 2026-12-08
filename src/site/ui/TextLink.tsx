import type { ComponentProps } from 'react'
import { linkLooks } from './linkLooks.ts'

type TextLinkProps = ComponentProps<'a'> & { look?: keyof typeof linkLooks }

export function TextLink({ look = 'inline', className, children, ...props }: TextLinkProps) {
  return (
    <a
      {...props}
      className={className === undefined ? linkLooks[look] : `${linkLooks[look]} ${className}`}
    >
      {children}
    </a>
  )
}
