import privacy from '../content/privacy.md'
import similarSites from '../content/similar-sites.md'
import streaming from '../content/streaming.md'
import terms from '../content/terms.md'
import { siteUrl } from './platform.ts'

export type MarkdownPage = { title: string; html: string }

/** フッターからリンクする文章のページ。文章は content/ のファイルで編集する */
export const PAGES: Record<string, MarkdownPage | undefined> = {
  '/terms': terms,
  '/privacy': privacy,
  '/streaming': streaming,
  '/similar-sites': similarSites,
}

/** ページの本文。{{origin}} はサイトのURLに置き換える */
export const pageHtml = (page: MarkdownPage) => page.html.replaceAll('{{origin}}', siteUrl(''))
