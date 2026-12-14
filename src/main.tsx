import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import privacy from '../content/privacy.md'
import similarSites from '../content/similar-sites.md'
import streaming from '../content/streaming.md'
import terms from '../content/terms.md'
import './index.css'
import App from './App.tsx'
import { Legal, type MarkdownPage } from './screens/Legal.tsx'

/** フッターからリンクする文章のページ。文章は content/ のファイルで編集する */
const PAGES: Record<string, MarkdownPage> = {
  '/terms': terms,
  '/privacy': privacy,
  '/streaming': streaming,
  '/similar-sites': similarSites,
}

function selectPage() {
  const page = PAGES[location.pathname.replace(/\/$/, '')]
  if (!page) return <App />
  document.title = `${page.title} | ${document.title}`
  return <Legal page={page} />
}

createRoot(document.getElementById('root')!).render(<StrictMode>{selectPage()}</StrictMode>)
