import { pageHtml, type MarkdownPage } from '../pages.ts'
import { Page } from './Page.tsx'

/** content/*.md の文章を表示するページ */
export function Legal({ page }: { page: MarkdownPage }) {
  return (
    <Page>
      <article className="legal" dangerouslySetInnerHTML={{ __html: pageHtml(page) }} />
    </Page>
  )
}
