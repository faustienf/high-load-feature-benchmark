export type IconProps = { className?: string }

export function iconClass(className: string | undefined, fallback = 'size-4 shrink-0') {
  return className ?? fallback
}
