const flashMs = 450
const fadedRing = 'inset 0 0 0 2px transparent'

export function flashCommit(element: HTMLElement, isWasted: boolean) {
  const colorToken = isWasted ? '--color-board-flash-wasted' : '--color-board-flash-commit'
  element.animate([{ boxShadow: `inset 0 0 0 2px var(${colorToken})` }, { boxShadow: fadedRing }], {
    duration: flashMs,
    easing: 'ease-out',
  })
}
