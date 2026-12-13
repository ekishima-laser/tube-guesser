import type { ReactNode } from 'react'
import { YouTubeLogo } from './YouTubeLogo.tsx'

type Props = {
  /** 省略するとトップページへのリンクになる */
  onLogo?: () => void
  children: ReactNode
}

export function Page({ onLogo, children }: Props) {
  return (
    <div className="page">
      <header className="site-header">
        <a
          className="logo"
          href="/"
          onClick={
            onLogo &&
            ((event) => {
              event.preventDefault()
              onLogo()
            })
          }
        >
          つべげっさー
        </a>
      </header>
      <main>{children}</main>
      <footer className="site-footer">
        <YouTubeLogo />
        <p>当サイトはYouTubeの公式サービスではありません。</p>
        <nav>
          <a href="/terms" target="_blank">
            利用規約
          </a>
          <a href="/privacy" target="_blank">
            プライバシーポリシー
          </a>
        </nav>
      </footer>
    </div>
  )
}
