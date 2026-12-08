import '../styles/site.css'
import { mountPage } from '../site/mountPage.tsx'
import { ResultsPage } from '../site/results/ResultsPage.tsx'
import { tidyPageLinks } from '../site/state/pageState.ts'

tidyPageLinks()
mountPage(<ResultsPage />)
