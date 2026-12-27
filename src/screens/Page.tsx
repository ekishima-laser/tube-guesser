import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { assetUrl, siteUrl } from '../platform.ts'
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
  const headerRef = useRef<HTMLElement>(null)
  const footerRef = useRef<HTMLElement>(null)
  useFixedHeights(headerRef, footerRef)
  return (
    <div className={className}>
      <header className="site-header" ref={headerRef}>
        <a
          className="logo"
          href={import.meta.env.BASE_URL}
          onClick={
            onLogo &&
            ((event) => {
              event.preventDefault()
              onLogo()
            })
          }
        >
          <img src={assetUrl('logo.svg')} alt="つべげっさー" width="100" height="40" />
        </a>
        {headerEnd}
      </header>
      <main>{children}</main>
      <footer className="site-footer" ref={footerRef}>
        <YouTubeLogo />
        <p>このゲームはYouTubeの公式サービスではありません。</p>
        <nav>
          <a href={siteUrl('/terms')} target="_blank">
            利用規約
          </a>
          <a href={siteUrl('/privacy')} target="_blank">
            プライバシーポリシー
          </a>
          <a href={siteUrl('/streaming')} target="_blank">
            配信・動画で利用したい方へ
          </a>
          <a href={siteUrl('/similar-sites')} target="_blank">
            このゲームをパクりたい方へ
          </a>
        </nav>
      </footer>
    </div>
  )
}

type ElementRef = { current: HTMLElement | null }

/** 上下に固定したヘッダーとフッターの高さを、CSSの --header-height・--footer-height に入れる */
function useFixedHeights(header: ElementRef, footer: ElementRef) {
  useLayoutEffect(() => {
    const root = document.documentElement.style
    const observer = new ResizeObserver(() => {
      root.setProperty('--header-height', `${header.current?.offsetHeight ?? 0}px`)
      root.setProperty('--footer-height', `${footer.current?.offsetHeight ?? 0}px`)
    })
    if (header.current) observer.observe(header.current)
    if (footer.current) observer.observe(footer.current)
    return () => observer.disconnect()
  }, [header, footer])
}
