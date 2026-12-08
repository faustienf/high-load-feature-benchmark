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
    />
  )
}
