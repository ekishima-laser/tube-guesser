import { formatScore, formatSeconds } from '../format.ts'
import type { Answer } from '../game/game.ts'
import { revealPenalties } from '../game/reveal.ts'
import { scoreBreakdown } from '../game/score.ts'

type Props = {
  answer: Answer
  maxScore: number
  baseScore: number
  listLength: number
  className?: string
}

const MEDIA_LABELS = ['サムネイルなし', 'サムネイル', '動画'] as const

const loss = (points: number) => (points > 0 ? `−${formatScore(points)}` : '0')

/** 1問の得点の内訳 */
export function ScoreTable({ answer, maxScore, baseScore, listLength, className = '' }: Props) {
  const { reveal, titleLength } = answer
  const penalties = revealPenalties(reveal, titleLength)
  const base = Math.min(baseScore, maxScore)
  const { timeLoss, missLoss, mediaLoss, titleLoss, score } = scoreBreakdown(
    maxScore,
    answer.seconds,
    listLength,
    answer.miss,
    penalties.media,
    penalties.title,
  )
  return (
    <table className={`score-table ${className}`}>
      <tbody>
        <tr>
          <th>基礎点数</th>
          <td />
          <td>{formatScore(base)}</td>
        </tr>
        <tr>
          <th>投稿時期ボーナス</th>
          <td />
          <td>+{formatScore(maxScore - base)}</td>
        </tr>
        <tr>
          <th>タイムペナルティ</th>
          <td>{formatSeconds(answer.seconds)}</td>
          <td>{loss(timeLoss)}</td>
        </tr>
        <tr>
          <th>ずれペナルティ</th>
          <td>{answer.distance}本</td>
          <td>{loss(missLoss)}</td>
        </tr>
        <tr>
          <th>情報表示ペナルティ</th>
          <td>{MEDIA_LABELS[reveal.media]}</td>
          <td>{loss(mediaLoss)}</td>
        </tr>
        <tr>
          {/* 項目名は空欄なので、値を左の列までつなげて幅を節約する */}
          <td colSpan={2}>
            タイトル {reveal.title}
            <small> / {titleLength}文字</small>
          </td>
          <td>{loss(titleLoss)}</td>
        </tr>
        <tr className="score-total">
          <th>獲得点数</th>
          <td />
          <td>{formatScore(score)}</td>
        </tr>
      </tbody>
    </table>
  )
}
