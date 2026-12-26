import { formatGap, formatScore, formatSeconds } from '../format.ts'
import type { Answer } from '../game/game.ts'
import { shownCount } from '../game/reveal.ts'
import { MAX_SCORE } from '../game/score.ts'

type Props = { answer: Answer }

const MEDIA_LABELS = ['サムネイルなし', 'モザイク', 'サムネイル', '動画'] as const

const loss = (points: number) => (points > 0 ? `−${formatScore(points)}` : '0')

/** 1問の得点の内訳 */
export function ScoreTable({ answer }: Props) {
  const { reveal, titleLength } = answer
  const { timeLoss, missLoss, mediaLoss, titleLoss, score } = answer.breakdown
  return (
    <table className="score-table">
      <tbody>
        <tr>
          <th>基礎点数</th>
          <td />
          <td>{formatScore(MAX_SCORE)}</td>
        </tr>
        <tr>
          <th>タイムペナルティ</th>
          <td>{formatSeconds(answer.seconds)}</td>
          <td>{loss(timeLoss)}</td>
        </tr>
        <tr>
          <th>ずれペナルティ</th>
          <td>{formatGap(answer.gap)}</td>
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
            タイトル {shownCount(reveal.title)}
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
