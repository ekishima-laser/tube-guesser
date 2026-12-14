import type { Channel } from '../../shared/types.ts'
import { formatDate, formatScore } from '../format.ts'
import type { Answer, Game } from '../game/game.ts'
import { totalScore } from '../game/score.ts'
import { channelUrl, shareText, xPostUrl } from '../share.ts'
import { ChannelLabel } from './ChannelLabel.tsx'
import { CopyLink } from './CopyLink.tsx'
import { ScoreTable } from './ScoreTable.tsx'
import {
  LinkIcon,
  RetryIcon,
  SearchIcon,
  SettingsIcon,
  ExternalIcon,
  ShareIcon,
  XIcon,
} from './icons.tsx'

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
  const text = shareText(channel, total, game.questions.length)
  const url = channelUrl(channel)

  return (
    <div className="split">
      <aside className="split-side">
        <h1>
          <ChannelLabel channel={channel} />
        </h1>
        <p className="total">
          <strong>{formatScore(total)}</strong>点<small> / {formatScore(totalScore(game.questions.length))}</small>
        </p>
        <h2>結果を共有</h2>
        <ul className="link-list">
          <li>
            <a className="link-item" href={xPostUrl(text, url)} target="_blank" rel="noreferrer">
              <XIcon />
              Xに投稿
            </a>
          </li>
          {'share' in navigator && (
            <li>
              <button
                type="button"
                className="link-item"
                onClick={() => navigator.share({ text, url }).catch(() => {})}
              >
                <ShareIcon />
                ほかのアプリで共有
              </button>
            </li>
          )}
          <li>
            <CopyLink url={url} className="link-item" icon={<LinkIcon />} />
          </li>
        </ul>
        <h2>次に遊ぶ</h2>
        <ul className="link-list">
          <li>
            <button type="button" className="link-item" onClick={onRetry}>
              <RetryIcon />
              もう一度遊ぶ
            </button>
          </li>
          <li>
            <button type="button" className="link-item" onClick={onSettings}>
              <SettingsIcon />
              設定を変える
            </button>
          </li>
          <li>
            <button type="button" className="link-item" onClick={onHome}>
              <SearchIcon />
              別のチャンネル
            </button>
          </li>
        </ul>
      </aside>

      <section className="split-main">
        <h2>結果</h2>
        <ol className="breakdown">
          {game.questions.map((video, i) => {
            const answer = answers[i]
            return (
              <li key={video.id}>
                <details>
                  <summary>
                    <img src={`https://i.ytimg.com/vi/${video.id}/mqdefault.jpg`} alt="" />
                    <span className="row-text">
                      <span className="row-title">{video.title}</span>
                      <span className="row-date">{formatDate(video.publishedAt)}</span>
                    </span>
                    <strong>{formatScore(answer.score)}点</strong>
                  </summary>
                  <div className="breakdown-detail">
                    <ScoreTable
                      answer={answer}
                      maxScore={game.maxScores[i]}
                      baseScore={game.baseScore}
                      listLength={game.list.length}
                      className="plain"
                    />
                    <a
                      href={`https://www.youtube.com/watch?v=${video.id}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <ExternalIcon />
                      YouTubeで見る
                    </a>
                  </div>
                </details>
              </li>
            )
          })}
        </ol>
      </section>
    </div>
  )
}
