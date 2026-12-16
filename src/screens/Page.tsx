import type { ReactNode } from 'react'
import { YouTubeLogo } from './YouTubeLogo.tsx'

type Props = {
  /** 省略するとトップページへのリンクになる */
  onLogo?: () => void
  /** ヘッダーの右側に置く内容 */
  headerEnd?: ReactNode
  /** ゲーム画面。画面の高さに収める */
  game?: boolean
  /** 本文を画面の幅いっぱいに使う */
  wide?: boolean
  /** タイトルから得点までとフッターの左に、配信者を表示するスペースを空ける */
  faceSpace?: boolean
  children: ReactNode
}

export function Page({ onLogo, headerEnd, game, wide, faceSpace, children }: Props) {
  const className = [
    'page',
    game && 'page-game',
    wide && 'page-wide',
    faceSpace && 'with-face-space',
  ]
    .filter(Boolean)
    .join(' ')
  return (
    <div className={className}>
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
        {headerEnd}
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
          <a href="/streaming" target="_blank">
            配信・動画で利用したい方へ
          </a>
          <a href="/similar-sites" target="_blank">
            このサイトをパクりたい方へ
          </a>
        </nav>
      </footer>
    </div>
  )
}
