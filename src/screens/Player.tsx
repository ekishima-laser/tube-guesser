import { useEffect, useRef, useState } from 'react'
import { thumbnailUrl } from '../thumbnail.ts'

/** YouTube IFrame Player API のうち使う部分 */
type YT = {
  Player: new (
    element: HTMLElement,
    options: {
      host: string
      videoId: string
      width: string
      height: string
      playerVars: Record<string, number>
      events: { onError: () => void }
    },
  ) => { destroy(): void }
}

declare global {
  interface Window {
    YT?: YT
    onYouTubeIframeAPIReady?: () => void
  }
}

let api: Promise<YT> | undefined

function loadApi(): Promise<YT> {
  // 開発中に画面だけ差し替わったときなど、APIを読み込み済みならそれを使う
  if (window.YT?.Player) return Promise.resolve(window.YT)
  api ??= new Promise<YT>((resolve, reject) => {
    window.onYouTubeIframeAPIReady = () => resolve(window.YT!)
    const script = document.createElement('script')
    script.src = 'https://www.youtube.com/iframe_api'
    script.onerror = () => {
      api = undefined
      reject(new Error('iframe_api'))
    }
    document.head.append(script)
  })
  return api
}

/**
 * 大きく表示するサムネイル。高解像度版（1280×720）がない動画は、標準版（480×360）にする。
 * 高解像度版がないときは、120×90の代わりの画像が返る。
 */
export function LargeThumbnail({ videoId, className }: { videoId: string; className?: string }) {
  const [fallback, setFallback] = useState(false)
  return (
    <img
      className={className}
      src={thumbnailUrl(videoId, fallback ? 'hqdefault' : 'maxresdefault')}
      alt=""
      onLoad={(event) => event.currentTarget.naturalWidth <= 120 && setFallback(true)}
      onError={() => setFallback(true)}
    />
  )
}

/** 出題動画の埋め込みプレーヤー。埋め込めない動画はサムネイルとリンクを表示する */
export function Player({ videoId }: { videoId: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const container = ref.current
    if (!container) return
    let player: { destroy(): void } | undefined
    let active = true
    loadApi().then(
      (yt) => {
        if (!active) return
        // APIが要素をiframeに置き換えるため、Reactが管理しない要素を渡す
        const target = document.createElement('div')
        container.append(target)
        player = new yt.Player(target, {
          host: 'https://www.youtube-nocookie.com',
          videoId,
          width: '100%',
          height: '100%',
          playerVars: { rel: 0, playsinline: 1 },
          events: { onError: () => setFailed(true) },
        })
      },
      () => active && setFailed(true),
    )
    return () => {
      active = false
      player?.destroy()
      container.replaceChildren()
    }
  }, [videoId])

  if (failed) {
    return (
      <a
        className="player"
        href={`https://www.youtube.com/watch?v=${videoId}`}
        target="_blank"
        rel="noreferrer"
      >
        <LargeThumbnail videoId={videoId} />
        <span>この動画はYouTubeで再生できます</span>
      </a>
    )
  }
  return <div className="player" ref={ref} />
}
