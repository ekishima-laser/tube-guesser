import { useEffect, useState, type MouseEvent as ReactMouseEvent } from 'react'
import { pageHtml, PAGES, type MarkdownPage } from '../pages.ts'
import { siteUrl } from '../platform.ts'
import { CopyLink } from './CopyLink.tsx'
import { Modal } from './Dialogs.tsx'

/**
 * PLiCy版のリンクの動作。埋め込みモードでは新しいタブを開けないため、利用規約などのページはゲーム内に表示し、
 * ほかのリンクは、開けなかったときにURLを表示する
 */
export function PlicyLinks() {
  const [path, setPath] = useState<string>()
  const [blockedUrl, setBlockedUrl] = useState<string>()

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const link = (event.target as Element).closest<HTMLAnchorElement>('a[target="_blank"]')
      if (!link || event.defaultPrevented) return
      event.preventDefault()
      // 文章の中の「/streaming」などは、自サイトのページを指す
      const url = new URL(link.getAttribute('href')!, siteUrl('/'))
      if (url.origin === siteUrl('') && PAGES[url.pathname]) {
        setPath(url.pathname)
        return
      }
      // noopener を付けると開けたかどうかがわからないため、開いたあとに切り離す
      const opened = window.open(url.href, '_blank')
      if (opened) opened.opener = null
      else setBlockedUrl(url.href)
    }
    document.addEventListener('click', onClick)
    return () => document.removeEventListener('click', onClick)
  }, [])

  const page = path && PAGES[path]
  return (
    <>
      {page && <PageDialog key={path} page={page} onClose={() => setPath(undefined)} />}
      {blockedUrl && <UrlDialog url={blockedUrl} onClose={() => setBlockedUrl(undefined)} />}
    </>
  )
}

/** 脚注へのリンクは、PLiCyのURLや履歴を変えないよう、スクロールだけする */
function scrollToNote(event: ReactMouseEvent) {
  const link = (event.target as Element).closest('a[href^="#"]')
  if (!link) return
  event.preventDefault()
  document.getElementById(decodeURIComponent(link.getAttribute('href')!.slice(1)))?.scrollIntoView()
}

function PageDialog({ page, onClose }: { page: MarkdownPage; onClose: () => void }) {
  return (
    <Modal className="page-dialog" label={page.title} onCancel={onClose}>
      <form method="dialog" className="page-dialog-bar">
        <button autoFocus>閉じる</button>
      </form>
      <article
        className="legal"
        onClick={scrollToNote}
        dangerouslySetInnerHTML={{ __html: pageHtml(page) }}
      />
    </Modal>
  )
}

function UrlDialog({ url, onClose }: { url: string; onClose: () => void }) {
  return (
    <Modal labelledBy="url-title" describedBy="url-text" onCancel={onClose}>
      <p id="url-title">ここではリンクを開けません。</p>
      <p id="url-text" className="confirm-text">
        URLをコピーして、ブラウザで開いてください。
      </p>
      <input
        className="url-field"
        value={url}
        readOnly
        aria-label="URL"
        onFocus={(event) => event.target.select()}
      />
      <form method="dialog" className="actions">
        <button>閉じる</button>
        <CopyLink url={url} className="primary" text="URLをコピー" />
      </form>
    </Modal>
  )
}
