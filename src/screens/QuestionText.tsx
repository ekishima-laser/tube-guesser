import { useEffect, useState } from 'react'
import { formatScore } from '../format.ts'
import { nextTitle, TITLE_STEPS, titleLoss, type RevealLosses } from '../game/reveal.ts'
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

type QuestionTitleProps = { chars: string[]; shown: number; onReveal: (step: number) => void }

export function QuestionTitle({ chars, shown, onReveal }: QuestionTitleProps) {
  const hidden = chars.length - shown
  // 残りが1文字なら、ボタンは1つにする
  const steps = hidden > 1 ? TITLE_STEPS : TITLE_STEPS.slice(0, 1)
  return (
    <div className="question-title">
      <h1>
        {chars.slice(0, shown).join('')}
        {hidden > 0 && <span className="title-rest">…（あと{hidden}文字）</span>}
      </h1>
      {hidden > 0 && (
        <div className="title-reveal">
          {steps.map((step) => {
            const next = nextTitle(shown, chars.length, step)
            const cost = titleLoss(next, chars.length) - titleLoss(shown, chars.length)
            return (
              <button key={step} type="button" onClick={() => onReveal(step)}>
                {next - shown}文字見る<small>−{cost}点</small>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

type LiveStatsProps = {
  startedAt: number
  listLength: number
  revealLoss: RevealLosses
}

/** 経過秒数と、今ずれなしで答えた場合の得点 */
export function LiveStats({ startedAt, listLength, revealLoss }: LiveStatsProps) {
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
  return <Stats time={`${Math.floor(seconds)}秒`} score={score} />
}

type StatsProps = { time: string; score: number }

export function Stats({ time, score }: StatsProps) {
  return (
    <p className="stats">
      <span>{time}</span>
      <span>
        得点 {formatScore(score)}
        <small> / {formatScore(MAX_SCORE)}</small>
      </span>
    </p>
  )
}
