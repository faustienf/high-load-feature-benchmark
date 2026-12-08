import { useEffect, useRef } from 'react'
import type { SegmentedOption } from './Segmented.tsx'
import { Segmented } from './Segmented.tsx'
import { revealChecked } from './revealChecked.ts'
import { ScrollLane } from './ScrollLane.tsx'

const mostFullWidthOptions = 4

type ViewSwitchProps<Value extends string | number> = {
  label: string
  options: readonly SegmentedOption<Value>[]
  value: Value
  onChange: (value: Value) => void
}

export function ViewSwitch<Value extends string | number>(props: ViewSwitchProps<Value>) {
  const contentRef = useRef<HTMLDivElement>(null)
  const isScrolling = props.options.length > mostFullWidthOptions

  useEffect(() => {
    if (isScrolling && contentRef.current !== null) revealChecked(contentRef.current)
  }, [isScrolling, props.value])

  if (!isScrolling) return <Segmented {...props} isFullWidth />
  return (
    <ScrollLane className="-mx-1">
      <div ref={contentRef} className="w-max p-1">
        <Segmented {...props} />
      </div>
    </ScrollLane>
  )
}
