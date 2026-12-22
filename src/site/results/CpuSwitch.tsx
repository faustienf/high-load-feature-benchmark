import { defaultScenario } from '../../core/scenario.ts'
import { Segmented } from '../ui/Segmented.tsx'

type CpuSwitchProps = {
  cpu: number
  options: readonly number[]
  onChange: (cpuSlowdown: number) => void
}

export function CpuSwitch({ cpu, options, onChange }: CpuSwitchProps) {
  if (options.length < 2) return null
  return (
    <Segmented
      label="CPU slowdown"
      prefix="CPU"
      options={options.map((option) => ({ value: option, label: `×${option}` }))}
      value={cpu}
      onChange={onChange}
      tone={cpu === defaultScenario.cpuSlowdown ? 'default' : 'strong'}
      segmentClassName="min-w-8 px-1 sm:min-w-10 sm:px-2"
    />
  )
}
