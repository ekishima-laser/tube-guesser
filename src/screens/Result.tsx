import type { CSSProperties } from 'react'
import type { Channel } from '../../shared/types.ts'
import { formatDate, formatScore, formatViews } from '../format.ts'
import type { Answer, Game } from '../game/game.ts'
import type { Settings, WordFilter } from '../game/settings.ts'
import {
  BIASES,
  COUNTS,
  EXCLUDE_DATED,
  INCLUDE_FIRST,
  ORDERS,
  POPULAR,
  SHOW_BRACKETS,
  TYPES,
} from './settingLabels.ts'
import { totalScore } from '../game/score.ts'
import { wordsOf } from '../game/questions.ts'
import { channelUrl, shareText, xPostUrl } from '../share.ts'
import { thumbnailUrl } from '../thumbnail.ts'
import { ChannelLabel } from './ChannelLabel.tsx'
import { CopyLink } from './CopyLink.tsx'
import { Duration } from './Duration.tsx'
import { ScoreBar } from './ScoreBar.tsx'
import { ScoreTable } from './ScoreTable.tsx'
import { useCountUp } from './useCountUp.ts'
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
  settings: Settings
  answers: Answer[]
  onRetry: () => void
  onSettings: () => void
  onHome: () => void
}

/** 合計点の数え上げにかける時間。CSSの .result-page の待ち時間もこれに合わせる */
const TOTAL_COUNT_UP_MS = 1200

export function Result({ channel, game, settings, answers, onRetry, onSettings, onHome }: Props) {
  const total = answers.reduce((sum, a) => sum + a.breakdown.score, 0)
  const text = shareText(channel, total, game.questions.length)
  const url = channelUrl(channel, settings)
  const shownTotal = useCountUp(total, TOTAL_COUNT_UP_MS)
  const totalText = formatScore(total)
  const maxText = formatScore(totalScore(game.questions.length))

  return (
    <div className={`split result-page${game.commentSpace ? ' with-comment-space' : ''}`}>
      <aside className="split-side">
        <h1>
          <ChannelLabel channel={channel} />
        </h1>
        {/* 桁数に合わせて文字を縮め、1行に収める */}
        <p
          className="total"
          style={{ '--chars': totalText.length, '--max-chars': maxText.length } as CSSProperties}
        >
          <strong aria-hidden="true">{formatScore(shownTotal)}</strong>
          <span className="visually-hidden">{totalText}</span>点<small> / {maxText}</small>
        </p>
        <h2>結果を共有</h2>
        <ul className="link-list">
          <li>
            <a className="link-item" href={xPostUrl(text, url)} target="_blank" rel="noreferrer">
              <XIcon />
              Xに投稿
            </a>
          </li>
          {/* 埋め込み先で共有が禁止されているときも出さない */}
          {navigator.canShare?.({ text, url }) && (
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
        <AppliedSettings settings={settings} questionCount={game.questions.length} />
        <h2>結果</h2>
        <ol className="breakdown">
          {game.questions.map((video, i) => {
            const answer = answers[i]
            return (
              // 上から順に出す。問題が多いときは11問目以降をまとめて出す
              <li
                key={video.id}
                style={{ '--delay': `${Math.min(i, 10) * 70}ms` } as CSSProperties}
              >
                <details>
                  <summary>
                    <span className="row-thumb">
                      <img src={thumbnailUrl(video.id)} alt="" />
                      <Duration video={video} />
                    </span>
                    <span className="row-text">
                      <span className="row-title">{video.title}</span>
                      <span className="row-date">
                        {formatDate(video.publishedAt)}
                        {video.details && (
                          <span className="row-views">{formatViews(video.details.viewCount)}</span>
                        )}
                      </span>
                    </span>
                    <span className="row-score">
                      <strong>{formatScore(answer.breakdown.score)}点</strong>
                      <ScoreBar score={answer.breakdown.score} />
                    </span>
                  </summary>
                  <div className="breakdown-detail">
                    <ScoreTable answer={answer} />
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

type AppliedSettingsProps = { settings: Settings; questionCount: number }

/** 適用中の出題設定。配信者向けの設定は出さない。出題数は実際に出題した数で示す */
function AppliedSettings({ settings, questionCount }: AppliedSettingsProps) {
  const label = <T,>(list: [T, string][], value: T) => list.find(([v]) => v === value)![1]
  // 「朝活」か「雑談」の形にする
  const words = (filter: WordFilter) =>
    wordsOf(filter)
      .map((w) => `「${w}」`)
      .join('か')
  const excluded = words(settings.excludeWord)
  const included = words(settings.includeWord)
  const items = [
    settings.count === 'all' && !settings.trial
      ? `${label(COUNTS, 'all')}（${questionCount}問）`
      : `${questionCount}問`,
    TYPES.filter(([t]) => settings.types.includes(t))
      .map(([, l]) => l)
      .join('・'),
    `出題の偏り: ${label(BIASES, settings.bias)}`,
    `出題の順番: ${label(ORDERS, settings.order)}`,
    settings.showBrackets && SHOW_BRACKETS,
    settings.popular && POPULAR,
    excluded && `${excluded}を含む動画を出題しない`,
    included && `${included}を含む動画を出題する`,
    settings.excludeDated && EXCLUDE_DATED,
    settings.includeFirst && INCLUDE_FIRST,
  ].filter(Boolean)
  return (
    <div className="applied-settings">
      <h2>設定</h2>
      <ul>
        {items.map((item) => (
          <li key={item as string}>{item}</li>
        ))}
      </ul>
    </div>
  )
}
