const ruleLengths = {
  stub: 'w-3 shrink-0',
  fill: 'min-w-3 flex-1',
} as const

type TitleRuleProps = {
  length?: keyof typeof ruleLengths
  className?: string
}

export function TitleRule({ length = 'fill', className = '' }: TitleRuleProps) {
  return (
    <span
      aria-hidden="true"
      className={`mt-[0.5lh] h-px self-start bg-line-strong ${ruleLengths[length]} ${className}`}
    />
  )
}
