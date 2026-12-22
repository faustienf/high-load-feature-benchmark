import type { ReactNode } from 'react'
import { Measured, Subscript } from '../ui/FormulaText.tsx'
import { Var } from './prose.tsx'

type MomentTimeProps = { moment: string; children?: ReactNode }

export function MomentTime({ moment, children }: MomentTimeProps) {
  return (
    <Var>
      <Measured>t</Measured>
      <Subscript>{moment}</Subscript>
      {children}
    </Var>
  )
}
