import { useSyncExternalStore } from 'react'
import type { ReactNode } from 'react'
import { MonitorIcon, MoonIcon, SunIcon } from '../ui/icons.tsx'
import { Segmented } from '../ui/Segmented.tsx'
import type { SegmentedOption } from '../ui/Segmented.tsx'
import {
  readServerThemePreference,
  readThemePreference,
  setThemePreference,
  subscribeThemePreference,
} from './themePreference.ts'
import type { ThemePreference } from './themePreference.ts'

function ThemeOption({ icon, name }: { icon: ReactNode; name: string }) {
  return (
    <>
      {icon}
      <span className="sr-only">{name}</span>
    </>
  )
}

const options: readonly SegmentedOption<ThemePreference>[] = [
  { value: 'system', label: <ThemeOption icon={<MonitorIcon />} name="System theme" /> },
  { value: 'light', label: <ThemeOption icon={<SunIcon />} name="Light theme" /> },
  { value: 'dark', label: <ThemeOption icon={<MoonIcon />} name="Dark theme" /> },
]

export function ThemeSwitch() {
  const preference = useSyncExternalStore(
    subscribeThemePreference,
    readThemePreference,
    readServerThemePreference,
  )
  return (
    <Segmented
      label="Theme"
      options={options}
      value={preference}
      onChange={setThemePreference}
      segmentClassName="w-9"
    />
  )
}
