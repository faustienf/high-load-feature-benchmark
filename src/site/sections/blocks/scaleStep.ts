import { getAppSize } from '../../../core/appLoad.ts'
import type { AppSize } from '../../../core/appLoad.ts'
import { listText } from '../../format/listText.ts'
import { countText } from '../../format/numberText.ts'

const firstScale = 1

const firstSize = getAppSize(firstScale)

const secondSize = getAppSize(firstScale + 1)

export const scaleStepAdds: AppSize = {
  components: secondSize.components - firstSize.components,
  subscriptions: secondSize.subscriptions - firstSize.subscriptions,
  features: secondSize.features - firstSize.features,
  sideEffects: secondSize.sideEffects - firstSize.sideEffects,
}

const sizeNames = {
  components: 'hidden components',
  subscriptions: 'subscriptions',
  features: 'features',
  sideEffects: 'side effects',
} as const satisfies Record<keyof AppSize, string>

const listedSizes = ['components', 'subscriptions', 'features', 'sideEffects'] as const

export const scaleStepAddedTexts = listedSizes.map(
  (size) => `+${countText(scaleStepAdds[size])} ${sizeNames[size]}`,
)

export const scaleStepSpoken = `Each app scale adds ${listText(
  listedSizes.map((size) => `${countText(scaleStepAdds[size])} ${sizeNames[size]}`),
)}`
