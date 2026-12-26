import { useEffect, useState, type CSSProperties } from 'react'
import { formatScore } from '../format.ts'
import { shownCount, TITLE_STEPS, titleLoss, type RevealLosses } from '../game/reveal.ts'
import { MAX_SCORE, scoreBreakdown, timeLoss } from '../game/score.ts'

/** 読み込み中に、タイトル・ボタン・経過秒数と得点の場所に出す仮の形 */
export function QuestionSkeleton() {
  return (
    <div className="question-text skeleton" aria-hidden="true">
      <div className="skeleton-line" />
      <div className="title-reveal">
        <div className="skeleton-button" />
        <div className="skeleton-button" />
      </div>
      <div className="stats">
        <div className="skeleton-line stat" />
        <div className="skeleton-line stat" />
      </div>
    </div>
  )
}

type QuestionTitleProps = {
  chars: string[]
  /** 各文字が見えているか */
  shown: boolean[]
  /** はじめから見えていた文字のほかに開いた文字数 */
  opened: number
  onRevealNext: (step: number) => void
  onRevealAt: (index: number) => void
}

export function QuestionTitle({ chars, shown, opened, onRevealNext, onRevealAt }: QuestionTitleProps) {
  const shownChars = shownCount(shown)
  /** 見えていない文字のうち、何枚目の札か */
  const panelOrder = shown.map((_, i) => i - shownCount(shown.slice(0, i)))
  const hidden = chars.length - shownChars
  // 残りが1文字なら、ボタンは1つにする
  const steps = hidden > 1 ? TITLE_STEPS : TITLE_STEPS.slice(0, 1)
  const costOf = (count: number) => titleLoss(opened + count) - titleLoss(opened)
  return (
    <div className="question-title">
      <h1>
        {chars.map((char, i) =>
          shown[i] ? (
            char
          ) : (
            <button
              key={i}
              type="button"
              className="title-panel"
              // 光の帯を前の札から順に通す
              style={{ '--i': panelOrder[i] } as CSSProperties}
              aria-label={`${i + 1}文字目を見る（−${costOf(1)}点）`}
              title={`−${costOf(1)}点`}
              onClick={() => onRevealAt(i)}
            />
          ),
        )}
      </h1>
      {hidden > 0 && (
        <div className="title-reveal">
          {steps.map((step) => {
            const count = Math.min(step, hidden)
            return (
              <button key={step} type="button" onClick={() => onRevealNext(step)}>
                {count}文字見る<small>−{costOf(count)}点</small>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

type LiveStatsProps = {
  views?: string
  startedAt: number
  listLength: number
  revealLoss: RevealLosses
}

/** 経過秒数と、今ずれなしで答えた場合の得点 */
export function LiveStats({ views, startedAt, listLength, revealLoss }: LiveStatsProps) {
  const [seconds, setSeconds] = useState(0)
  useEffect(() => {
    const id = setInterval(() => setSeconds((performance.now() - startedAt) / 1000), 100)
    return () => clearInterval(id)
  }, [startedAt])
  const { score } = scoreBreakdown({
    ...revealLoss,
    timeLoss: timeLoss(seconds, listLength),
    missLoss: 0,
  })
  return <Stats views={views} time={`${Math.floor(seconds)}秒`} score={score} />
}

/** 再生回数は経過秒数と同じ行の左に置く */
type StatsProps = { views?: string; time: string; score: number }

export function Stats({ views, time, score }: StatsProps) {
  return (
    <p className="stats">
      <span className="stats-time">
        {views && <span>{views}</span>}
        <span>{time}</span>
      </span>
      <span>
        得点 {formatScore(score)}
        <small> / {formatScore(MAX_SCORE)}</small>
      </span>
    </p>
  )
}
