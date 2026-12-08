export type ParamError = { param: string; message: string }

export const runOrders = ['forward', 'reverse'] as const
export type RunOrder = (typeof runOrders)[number]

export const localRunId = 'local'

const runIdPattern = /^[A-Za-z0-9-]{1,64}$/
const positiveIntegerPattern = /^[1-9][0-9]*$/

function lastValueOf(params: URLSearchParams, name: string) {
  return params.getAll(name).at(-1)
}

export function isParamError(value: unknown): value is ParamError {
  return typeof value === 'object' && value !== null && 'param' in value && 'message' in value
}

export function readExactChoice<Choice extends string>(
  params: URLSearchParams,
  name: string,
  choices: readonly Choice[],
  fallback: Choice,
): Choice | ParamError {
  const value = lastValueOf(params, name)
  if (value === undefined) return fallback
  const choice = choices.find((each) => each === value)
  if (choice !== undefined) return choice
  return {
    param: name,
    message: `${name} must be one of ${choices.join(', ')}, got ${JSON.stringify(value)}`,
  }
}

function describeRange(max: number | undefined) {
  return max === undefined ? 'a whole number of at least 1' : `a whole number from 1 to ${max}`
}

export function checkPositiveInteger(
  params: URLSearchParams,
  name: string,
  max?: number,
): ParamError | null {
  const value = lastValueOf(params, name)
  if (value === undefined) return null
  const number = Number(value)
  const isInRange = Number.isSafeInteger(number) && (max === undefined || number <= max)
  if (positiveIntegerPattern.test(value) && isInRange) return null
  return {
    param: name,
    message: `${name} must be ${describeRange(max)}, got ${JSON.stringify(value)}`,
  }
}

export function readRunOrder(params: URLSearchParams): RunOrder | ParamError {
  return readExactChoice(params, 'order', runOrders, 'forward')
}

export function readRunId(params: URLSearchParams): string {
  const value = lastValueOf(params, 'runId')
  return value !== undefined && runIdPattern.test(value) ? value : localRunId
}
