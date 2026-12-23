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

/** モザイクの横のマス数 */
const MOSAIC_COLUMNS = 64

/** LargeThumbnail と同じ画像を、高解像度版がなければ標準版にして読み込む */
function loadLargeThumbnail(videoId: string, onLoad: (image: HTMLImageElement) => void) {
  const load = (size: 'maxresdefault' | 'hqdefault') => {
    const image = new Image()
    const fallback = () => size === 'maxresdefault' && load('hqdefault')
    image.onload = () => (image.naturalWidth <= 120 ? fallback() : onLoad(image))
    image.onerror = fallback
    image.src = thumbnailUrl(videoId, size)
  }
  load('maxresdefault')
}

/** 16:9の中央を切り出し、半分ずつ縮めて width×height にする。一度に縮めると色が平均されない */
function drawMosaic(canvas: HTMLCanvasElement, image: HTMLImageElement, width: number) {
  const height = Math.round((width * 9) / 16)
  let sw = image.naturalWidth
  let sh = Math.round((sw * 9) / 16)
  if (sh > image.naturalHeight) {
    sh = image.naturalHeight
    sw = Math.round((sh * 16) / 9)
  }
  let source: CanvasImageSource = image
  let sx = (image.naturalWidth - sw) / 2
  let sy = (image.naturalHeight - sh) / 2
  while (sw > width * 2) {
    const step = document.createElement('canvas')
    step.width = Math.ceil(sw / 2)
    step.height = Math.ceil(sh / 2)
    step.getContext('2d')!.drawImage(source, sx, sy, sw, sh, 0, 0, step.width, step.height)
    source = step
    sx = sy = 0
    sw = step.width
    sh = step.height
  }
  canvas.width = width
  canvas.height = height
  canvas.getContext('2d')!.drawImage(source, sx, sy, sw, sh, 0, 0, width, height)
}

/** モザイクをかけたサムネイル */
export function MosaicThumbnail({ videoId }: { videoId: string }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const [image, setImage] = useState<HTMLImageElement | null>(null)

  useEffect(() => {
    let active = true
    loadLargeThumbnail(videoId, (loaded) => active && setImage(loaded))
    return () => {
      active = false
    }
  }, [videoId])

  useEffect(() => {
    if (ref.current && image) drawMosaic(ref.current, image, MOSAIC_COLUMNS)
  }, [image])

  return <canvas ref={ref} className="mosaic" />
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
