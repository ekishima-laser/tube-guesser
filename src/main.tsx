import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { Privacy, Terms } from './screens/Legal.tsx'

function selectPage() {
  switch (location.pathname.replace(/\/$/, '')) {
    case '/terms':
      document.title = `利用規約 | ${document.title}`
      return <Terms />
    case '/privacy':
      document.title = `プライバシーポリシー | ${document.title}`
      return <Privacy />
    default:
      return <App />
  }
}

createRoot(document.getElementById('root')!).render(<StrictMode>{selectPage()}</StrictMode>)
