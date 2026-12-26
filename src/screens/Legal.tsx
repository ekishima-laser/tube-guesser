import { Page } from './Page.tsx'

export type MarkdownPage = { title: string; html: string }

/** content/*.md の文章を表示するページ。{{origin}} はサイトのURLに置き換える */
export function Legal({ page }: { page: MarkdownPage }) {
  const html = page.html.replaceAll('{{origin}}', location.origin)
  return (
    <Page>
      <article className="legal" dangerouslySetInnerHTML={{ __html: html }} />
    </Page>
  )
}
