import type { CSSProperties } from 'react'
import { MAX_SCORE } from '../game/score.ts'

/** 満点のうち何割取れたかを、動画のシークバーの形で示す */
export function ScoreBar({ score }: { score: number }) {
  return (
    <span
      className="score-bar"
      style={{ '--ratio': score / MAX_SCORE } as CSSProperties}
      aria-hidden="true"
    >
      <span className="score-bar-fill" />
      <span className="score-bar-thumb" />
    </span>
  )
}
