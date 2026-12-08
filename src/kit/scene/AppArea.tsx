import { AppAreaView } from '../views/AppAreaView.tsx'
import { useScene } from './SceneContext.ts'

export function AppArea() {
  const { app, components } = useScene()
  const AppComponent = components.appComponent
  const componentIds = Array.from({ length: app.components }, (_, id) => id)
  return (
    <AppAreaView app={app}>
      {componentIds.map((id) => (
        <AppComponent key={id} id={id} />
      ))}
    </AppAreaView>
  )
}
