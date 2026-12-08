import type { ReactNode } from 'react'
import type { DatasetChoice } from '../state/datasetChoice.ts'
import { GlobeIcon, LaptopIcon } from '../ui/icons.tsx'
import { Segmented } from '../ui/Segmented.tsx'
import type { SegmentedOption } from '../ui/Segmented.tsx'

function DatasetOption({ icon, name }: { icon: ReactNode; name: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      {icon}
      {name}
    </span>
  )
}

const options: readonly SegmentedOption<DatasetChoice>[] = [
  { value: 'published', label: <DatasetOption icon={<GlobeIcon />} name="Published" /> },
  { value: 'device', label: <DatasetOption icon={<LaptopIcon />} name="This device" /> },
]

type DatasetSwitchProps = {
  value: DatasetChoice
  onChange: (choice: DatasetChoice) => void
  isFullWidth?: boolean
}

export function DatasetSwitch({ value, onChange, isFullWidth = false }: DatasetSwitchProps) {
  return (
    <Segmented
      label="Dataset"
      options={options}
      value={value}
      onChange={onChange}
      isFullWidth={isFullWidth}
    />
  )
}
