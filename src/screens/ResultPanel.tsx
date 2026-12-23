import { useLayoutEffect, useRef, type RefObject } from 'react'
import { formatScore } from '../format.ts'
import { MAX_SCORE } from '../game/score.ts'
import { thumbnailUrl } from '../thumbnail.ts'
import { ExternalIcon } from './icons.tsx'
import { LargeThumbnail } from './Player.tsx'
import { ScoreBar } from './ScoreBar.tsx'
import { useCountUp } from './useCountUp.ts'

type ResultPanelProps = {
  videoId: string
  score: number
  onDetails: () => void
  /** 次の問題の動画。最後の問題ではなし */
  nextId?: string
  nextRef: RefObject<HTMLButtonElement | null>
  onNext: () => void
}

/** 回答後、映像の位置に出す結果 */
export function ResultPanel(props: ResultPanelProps) {
  const { videoId, score, onDetails, nextId, nextRef, onNext } = props
  const shownScore = useCountUp(score, 2000)
  const panelRef = useRef<HTMLDivElement>(null)
  const scoreRef = useRef<HTMLParagraphElement>(null)

  // 点数は最初、表示領域の中央に出してから定位置へ上げる。中央までの距離を測っておく
  useLayoutEffect(() => {
    const panel = panelRef.current
    const scoreEl = scoreRef.current
    const body = scoreEl?.offsetParent as HTMLElement | null
    if (!panel || !scoreEl || !body) return
    const center = body.offsetTop + scoreEl.offsetTop + scoreEl.offsetHeight / 2
    scoreEl.style.setProperty('--from-y', `${panel.clientHeight / 2 - center}px`)
  }, [])

  return (
    <div className="player result" aria-live="polite" ref={panelRef}>
      <LargeThumbnail videoId={videoId} />
      <div className="result-body">
        <p className="result-score" ref={scoreRef}>
          <small>獲得点数</small>
          <span className="result-score-value" aria-hidden="true">
            {formatScore(shownScore)}
            <small> / {formatScore(MAX_SCORE)}</small>
          </span>
          <span className="visually-hidden">
            {formatScore(score)}点 / {formatScore(MAX_SCORE)}点
          </span>
        </p>
        <button type="button" className="result-details" onClick={onDetails}>
          詳細を見る
        </button>
      </div>
      <ScoreBar score={shownScore} />
      <a
        className="result-thumb"
        href={`https://www.youtube.com/watch?v=${videoId}`}
        target="_blank"
        rel="noreferrer"
      >
        <LargeThumbnail videoId={videoId} />
        <span className="result-thumb-label">
          <ExternalIcon />
          YouTubeで見る
        </span>
      </a>
      <button type="button" className="primary result-next" ref={nextRef} onClick={onNext}>
        {nextId && (
          <img
            className="blurred"
            src={thumbnailUrl(nextId)}
            alt=""
          />
        )}
        <span className="result-next-label">{nextId ? '次の問題へ' : '結果を見る'}</span>
      </button>
    </div>
  )
}
