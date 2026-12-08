const fadeClearancePx = 32

export function revealChecked(content: HTMLElement) {
  const scroller = content.parentElement
  const option = content.querySelector('input:checked')?.closest('label')
  if (scroller === null || option === null || option === undefined) return
  const start = option.offsetLeft - fadeClearancePx
  const end = option.offsetLeft + option.offsetWidth + fadeClearancePx
  if (start < scroller.scrollLeft) scroller.scrollLeft = Math.max(0, start)
  else if (end > scroller.scrollLeft + scroller.clientWidth) {
    scroller.scrollLeft = end - scroller.clientWidth
  }
}
