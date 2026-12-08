import { useEffect } from 'react'
import { SiteShell } from '../shell/SiteShell.tsx'
import { ContentsBar, ContentsSidebar } from './contents/Contents.tsx'
import { followHashChanges, revealHashTarget } from './contents/sectionJump.ts'
import { MethodologyHero } from './MethodologyHero.tsx'
import { AppLoadSection } from './sections/AppLoadSection.tsx'
import { FairnessSection } from './sections/FairnessSection.tsx'
import { HeadroomSection } from './sections/HeadroomSection.tsx'
import { LegacyPassSection } from './sections/LegacyPassSection.tsx'
import { LimitationsSection } from './sections/LimitationsSection.tsx'
import { MeasurementSection } from './sections/MeasurementSection.tsx'
import { PurposeSection } from './sections/PurposeSection.tsx'
import { RepeatsSection } from './sections/RepeatsSection.tsx'
import { ScenarioSection } from './sections/ScenarioSection.tsx'
import { SeveritySection } from './sections/SeveritySection.tsx'

export function MethodologyPage() {
  useEffect(revealHashTarget, [])
  useEffect(followHashChanges, [])
  return (
    <SiteShell page="methodology" toolbar={<ContentsBar />}>
      <div className="lg:grid lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-8 xl:gap-12">
        <div className="hidden lg:block">
          <ContentsSidebar />
        </div>
        <div className="min-w-0 space-y-4 sm:space-y-6">
          <MethodologyHero />
          <PurposeSection />
          <ScenarioSection />
          <AppLoadSection />
          <MeasurementSection />
          <RepeatsSection />
          <SeveritySection />
          <HeadroomSection />
          <FairnessSection />
          <LimitationsSection />
          <LegacyPassSection />
        </div>
      </div>
    </SiteShell>
  )
}
