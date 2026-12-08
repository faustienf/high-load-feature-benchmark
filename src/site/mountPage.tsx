import { createRoot } from 'react-dom/client'
import type { ReactNode } from 'react'

export function mountPage(page: ReactNode) {
  const container = document.getElementById('root')
  if (!container) throw new Error('The page has no #root element')
  createRoot(container).render(page)
}
