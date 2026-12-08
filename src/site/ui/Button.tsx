import type { ComponentProps } from 'react'
import { buttonClassName } from './buttonLooks.ts'
import type { ButtonSize, ButtonVariant } from './buttonLooks.ts'

type ButtonProps = ComponentProps<'button'> & {
  variant?: ButtonVariant
  size?: ButtonSize
}

export function Button({ variant = 'outline', size = 'main', className, ...props }: ButtonProps) {
  return (
    <button
      type="button"
      {...props}
      className={`${buttonClassName(variant, size)} ${className ?? ''}`}
    />
  )
}
