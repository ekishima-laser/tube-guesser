import type { Channel } from '../../shared/types.ts'
import { formatDate, formatScore, formatSeconds } from '../format.ts'
import type { Answer, Game } from '../game/game.ts'
import { TOTAL_SCORE } from '../game/score.ts'
import { channelUrl, shareText, xPostUrl } from '../share.ts'
import { CopyLink } from './CopyLink.tsx'

type Props = {
  channel: Channel
  game: Game
  answers: Answer[]
  onRetry: () => void
  onSettings: () => void
  onHome: () => void
}

export function Result({ channel, game, answers, onRetry, onSettings, onHome }: Props) {
  const total = answers.reduce((sum, a) => sum + a.score, 0)
  const text = shareText(channel, total)
  const url = channelUrl(channel)

  return (
    <>
      <section className="total">
        <h1>{channel.title}</h1>
        <p>
          <strong>{formatScore(total)}</strong>点<small> / {formatScore(TOTAL_SCORE)}</small>
        </p>
        <div className="actions">
          <a className="button primary" href={xPostUrl(text, url)} target="_blank" rel="noreferrer">
            Xに投稿
          </a>
          {'share' in navigator && (
            <button type="button" onClick={() => navigator.share({ text, url }).catch(() => {})}>
              ほかのアプリで共有
            </button>
          )}
          <CopyLink url={url} />
        </div>
      </section>

      <ol className="breakdown">
        {game.questions.map((video, i) => {
          const { seconds, score, distance, penalty } = answers[i]
          return (
            <li key={video.id}>
              <a
                href={`https://www.youtube.com/watch?v=${video.id}`}
                target="_blank"
                rel="noreferrer"
              >
                <img src={`https://i.ytimg.com/vi/${video.id}/mqdefault.jpg`} alt="" />
                <span className="row-text">
                  <span className="row-title">{video.title}</span>
                  <span className="row-date">{formatDate(video.publishedAt)}</span>
                </span>
              </a>
              <p>
                <strong>{formatScore(score)}点</strong>
                <small>満点 {formatScore(game.maxScores[i])}</small>
                <small>
                  {formatSeconds(seconds)}
                  {distance > 0 && ` ・ ${distance}本ずれ`}
                </small>
                {penalty > 0 && <small>ヒント −{Math.round(penalty * 100)}%</small>}
              </p>
            </li>
          )
        })}
      </ol>

      <div className="actions">
        <button type="button" className="primary" onClick={onRetry}>
          もう一度遊ぶ
        </button>
        <button type="button" onClick={onSettings}>
          設定を変える
        </button>
        <button type="button" onClick={onHome}>
          別のチャンネル
        </button>
      </div>
    </>
  )
}
