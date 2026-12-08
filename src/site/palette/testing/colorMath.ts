export type Rgb = readonly [number, number, number]

export type Oklab = readonly [number, number, number]

export type VisionDeficiency = 'protan' | 'deutan'

type Matrix = readonly [Rgb, Rgb, Rgb]

const hexColor = /^#([0-9a-f]{6})$/i

const machadoMatrices: Readonly<Record<VisionDeficiency, Matrix>> = {
  protan: [
    [0.152286, 1.052583, -0.204868],
    [0.114503, 0.786281, 0.099216],
    [-0.003882, -0.048116, 1.051998],
  ],
  deutan: [
    [0.367322, 0.860646, -0.227968],
    [0.280085, 0.672501, 0.047413],
    [-0.01182, 0.04294, 0.968881],
  ],
}

function channelAt(hex: string, index: number) {
  return Number.parseInt(hex.slice(1 + index * 2, 3 + index * 2), 16) / 255
}

export function parseHex(hex: string): Rgb {
  if (!hexColor.test(hex)) throw new Error(`${hex} is not a #rrggbb color`)
  return [channelAt(hex, 0), channelAt(hex, 1), channelAt(hex, 2)]
}

function toLinear(channel: number) {
  return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
}

function fromLinear(channel: number) {
  const clamped = Math.min(1, Math.max(0, channel))
  return clamped <= 0.0031308 ? clamped * 12.92 : 1.055 * clamped ** (1 / 2.4) - 0.055
}

function linearOf(rgb: Rgb): Rgb {
  return [toLinear(rgb[0]), toLinear(rgb[1]), toLinear(rgb[2])]
}

function multiply(matrix: Matrix, vector: Rgb): Rgb {
  const row = (values: Rgb) => values[0] * vector[0] + values[1] * vector[1] + values[2] * vector[2]
  return [row(matrix[0]), row(matrix[1]), row(matrix[2])]
}

export function relativeLuminance(hex: string) {
  const [red, green, blue] = linearOf(parseHex(hex))
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue
}

export function contrastRatio(foreground: string, background: string) {
  const first = relativeLuminance(foreground)
  const second = relativeLuminance(background)
  return (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05)
}

function linearToOklab([red, green, blue]: Rgb): Oklab {
  const long = Math.cbrt(0.4122214708 * red + 0.5363325363 * green + 0.0514459929 * blue)
  const medium = Math.cbrt(0.2119034982 * red + 0.6806995451 * green + 0.1073969566 * blue)
  const short = Math.cbrt(0.0883024619 * red + 0.2817188376 * green + 0.6299787005 * blue)
  return [
    0.2104542553 * long + 0.793617785 * medium - 0.0040720468 * short,
    1.9779984951 * long - 2.428592205 * medium + 0.4505937099 * short,
    0.0259040371 * long + 0.7827717662 * medium - 0.808675766 * short,
  ]
}

function oklabToLinear([lightness, a, b]: Oklab): Rgb {
  const long = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const medium = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const short = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3
  return [
    4.0767416621 * long - 3.3077115913 * medium + 0.2309699292 * short,
    -1.2684380046 * long + 2.6097574011 * medium - 0.3413193965 * short,
    -0.0041960863 * long - 0.7034186147 * medium + 1.707614701 * short,
  ]
}

export function oklabOf(hex: string): Oklab {
  return linearToOklab(linearOf(parseHex(hex)))
}

export function oklabLightness(hex: string) {
  return oklabOf(hex)[0]
}

function toHex(rgb: Rgb) {
  return `#${rgb
    .map((channel) =>
      Math.round(fromLinear(channel) * 255)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`
}

export function mixOklab(from: string, to: string, share: number) {
  const start = oklabOf(from)
  const end = oklabOf(to)
  const mixed: Oklab = [
    start[0] + (end[0] - start[0]) * share,
    start[1] + (end[1] - start[1]) * share,
    start[2] + (end[2] - start[2]) * share,
  ]
  return toHex(oklabToLinear(mixed))
}

function distance(left: Oklab, right: Oklab) {
  return Math.hypot(left[0] - right[0], left[1] - right[1], left[2] - right[2]) * 100
}

export function deltaE(left: string, right: string) {
  return distance(oklabOf(left), oklabOf(right))
}

function simulatedOklab(hex: string, deficiency: VisionDeficiency) {
  return linearToOklab(multiply(machadoMatrices[deficiency], linearOf(parseHex(hex))))
}

export function deficientDeltaE(left: string, right: string) {
  return Math.min(
    distance(simulatedOklab(left, 'protan'), simulatedOklab(right, 'protan')),
    distance(simulatedOklab(left, 'deutan'), simulatedOklab(right, 'deutan')),
  )
}
