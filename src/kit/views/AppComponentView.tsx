import type { ViewProps } from './viewProps.ts'

export function AppComponentView({ view, rootRef }: ViewProps<'appComponent'>) {
  return (
    <div ref={rootRef}>
      {`${view.bucketA} ${view.statusB} ${view.dataC} ${view.bucketD} ${view.statusE}`}
    </div>
  )
}
