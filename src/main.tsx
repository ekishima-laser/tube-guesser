import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { PAGES } from './pages.ts'
import { PLICY } from './platform.ts'
import { Legal } from './screens/Legal.tsx'
import { PlicyLinks } from './screens/PlicyLinks.tsx'

function selectPage() {
  if (PLICY) {
    return (
      <>
        <App />
        <PlicyLinks />
      </>
    )
  }
  const page = PAGES[location.pathname.replace(/\/$/, '')]
  if (!page) return <App />
  document.title = `${page.title} | ${document.title}`
  return <Legal page={page} />
}

createRoot(document.getElementById('root')!).render(<StrictMode>{selectPage()}</StrictMode>)
