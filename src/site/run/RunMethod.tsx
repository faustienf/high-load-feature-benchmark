import { Code } from '../ui/Code.tsx'
import { Disclosure } from '../ui/Disclosure.tsx'
import { ArrowRightIcon } from '../ui/icons.tsx'
import { TextLink } from '../ui/TextLink.tsx'

const base = import.meta.env.BASE_URL

export function RunMethod() {
  return (
    <Disclosure summary="How the Run page measures" look="boxed">
      <ul className="max-w-prose list-disc space-y-2 pl-5 text-sm text-ink-muted">
        <li>
          Each run loads the runner page in a frame of this page (<Code>/runner/?mode=embed</Code>),
          with the same schedule, pacing and checks as a published run. Within a repeat the cells
          run in order, on even repeats in reverse.
        </li>
        <li>
          While a run plays, this page does not change: the samples are kept in memory, and the
          progress line moves on only between runs.
        </li>
        <li>
          Unlike <Code>pnpm bench</Code>, which opens a fresh browser context for every run, here
          every run shares this page and one memory heap, so heap readings are less reliable. Keep
          the tab in front and the computer otherwise idle.
        </li>
        <li>
          This page records the browser, the system, the frame size, the pixel ratio, cross-origin
          isolation, the timer resolution and the frame rate. A page cannot read the processor or
          the memory size, so those stay empty.
        </li>
        <li>
          The results are checked by the same validator as the published passes and saved in this
          browser (IndexedDB). Nothing is uploaded; export the JSON to keep or move it.
        </li>
      </ul>
      <p className="mt-3 text-sm">
        <TextLink look="action" href={`${base}methodology/`} className="min-h-8">
          How the benchmark measures
          <ArrowRightIcon />
        </TextLink>
      </p>
    </Disclosure>
  )
}
