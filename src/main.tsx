import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter'
import '@fontsource-variable/source-serif-4'
import './i18n'
import './styles/index.css'
import App from './App'
import { usePrefs } from './store/prefs'

// Accessibility preferences (NFR-14) are applied as root classes.
const applyPrefs = () => {
  const { largeText, reduceMotion } = usePrefs.getState()
  document.documentElement.classList.toggle('large-text', largeText)
  document.documentElement.classList.toggle('reduce-motion', reduceMotion)
}
applyPrefs()
usePrefs.subscribe(applyPrefs)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
