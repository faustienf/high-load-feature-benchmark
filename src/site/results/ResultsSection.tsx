import type { ComponentProps } from 'react'
import { Section } from '../ui/Section.tsx'
import { resultsSectionLook } from './resultsSections.ts'

type ResultsSectionProps = Omit<ComponentProps<typeof Section>, 'mark'>

export function ResultsSection({ id, ...props }: ResultsSectionProps) {
  const { mark } = resultsSectionLook(id)
  return <Section {...props} id={id} mark={mark} />
}
