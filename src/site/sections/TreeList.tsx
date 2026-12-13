import type { ReactNode } from 'react'

type TreeListProps = {
  label?: string
  className?: string
  children: ReactNode
}

export function TreeList({ label, className, children }: TreeListProps) {
  return (
    <ul aria-label={label} className={`ml-1.5 ${className ?? ''}`}>
      {children}
    </ul>
  )
}

type TreeBranchProps = {
  className?: string
  children: ReactNode
}

export function TreeBranch({ className, children }: TreeBranchProps) {
  return (
    <li className={`group/branch relative pl-4 ${className ?? ''}`}>
      <span
        aria-hidden="true"
        className="absolute top-0 left-0 h-4 w-3 border-b border-l border-line-strong"
      />
      <span
        aria-hidden="true"
        className="absolute top-4 bottom-0 left-0 border-l border-line-strong group-last/branch:hidden"
      />
      {children}
    </li>
  )
}
