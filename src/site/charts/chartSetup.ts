import {
  CategoryScale,
  Chart,
  LinearScale,
  LineController,
  LineElement,
  LogarithmicScale,
  PointElement,
  Tooltip,
} from 'chart.js'

let isSetUp = false

export function setUpCharts() {
  if (isSetUp) return
  Chart.register(
    LineController,
    LineElement,
    PointElement,
    CategoryScale,
    LinearScale,
    LogarithmicScale,
    Tooltip,
  )
  Chart.defaults.font.family = getComputedStyle(document.body).fontFamily
  isSetUp = true
}
