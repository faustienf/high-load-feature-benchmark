// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest'
import { technologyCatalog } from '../../technologies/catalog.ts'
import {
  checkContractCell,
  checkHooks,
  checkRemount,
  contractCells,
} from '../testing/technologyContract.tsx'

afterEach(() => {
  document.body.replaceChildren()
})

describe.each(technologyCatalog.map((entry) => [entry.meta.id, entry] as const))(
  '%s on the scene',
  (_, entry) => {
    it('defines all fifteen hooks', async () => {
      expect(checkHooks(await entry.loadBindings())).toBeNull()
    })

    it.each(contractCells)(
      'commits, recomputes and runs side effects as expected for $users users at scale $scale',
      async (cell) => {
        expect(checkContractCell(await entry.loadBindings(), entry.meta, cell)).toBeNull()
      },
      90_000,
    )

    it('leaves nothing behind on unmount and mounts cleanly again', async () => {
      expect(checkRemount(await entry.loadBindings())).toBeNull()
    })
  },
)
