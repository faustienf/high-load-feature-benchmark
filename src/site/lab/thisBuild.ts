import { readBuildFacts } from '../../results/buildFacts.ts'

declare const __STATE_BENCH_BUILD__: unknown

export const thisBuild = readBuildFacts(__STATE_BENCH_BUILD__)
