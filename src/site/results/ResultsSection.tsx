import type { ComponentProps } from 'react'
import { Section } from '../ui/Section.tsx'
import { resultsSectionLook } from './resultsSections.ts'

type ResultsSectionProps = Omit<ComponentProps<typeof Section>, 'tint' | 'mark'>

export function ResultsSection({ id, ...props }: ResultsSectionProps) {
  const { tint, mark } = resultsSectionLook(id)
  return <Section {...props} id={id} tint={tint} mark={mark} />
}
