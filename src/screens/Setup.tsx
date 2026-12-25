import { useEffect, useState } from 'react'
import type { Channel, Video, VideoType } from '../../shared/types.ts'
import { fetchMoreVideos, fetchVideos } from '../api.ts'
import { listCandidates, questionCount } from '../game/questions.ts'
import type { Settings, WordFilter } from '../game/settings.ts'
import { channelUrl } from '../share.ts'
import { ChannelLabel } from './ChannelLabel.tsx'
import { CopyLink } from './CopyLink.tsx'
import { LinkIcon, SearchIcon } from './icons.tsx'
import { useWide } from './useWide.ts'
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

type Props = {
  channel: Channel
  settings: Settings
  onChange: (settings: Settings) => void
  onStart: (videos: Video[]) => void
  onHome: () => void
}

export function Setup({ channel, settings, onChange, onStart, onHome }: Props) {
  const [videos, setVideos] = useState<Video[] | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    // 裏で本数を増やし、詳細を補う。詳細の補完・取り直し・続きの取得で、最大5回呼び出す。失敗しても今の動画で遊べる
    const extend = async () => {
      for (let i = 0; i < 5; i++) {
        const more = await fetchMoreVideos(channel.id, signal)
        if (more.videos) setVideos(more.videos)
        if (!more.more) return
      }
    }
    fetchVideos(channel.id, signal).then(
      (data) => {
        setVideos(data.videos)
        if (data.more) extend().catch(() => {})
      },
      (reason: Error) => {
        if (!signal.aborted) setError(reason.message)
      },
    )
    return () => controller.abort()
  }, [channel.id])

  const set = (patch: Partial<Settings>) => onChange({ ...settings, ...patch })
  const toggleType = (type: VideoType) =>
    set({
      types: settings.types.includes(type)
        ? settings.types.filter((t) => t !== type)
        : [...settings.types, type],
    })
  const count = videos ? listCandidates(videos, settings).length : 0
  const needed = questionCount(settings, count)
  const playable = count >= needed
  // PCでは左の列に、スマホでは設定の下に置く
  const wide = useWide()
  const start = (
    <div className="start" aria-live="polite">
      {error ? (
        <p className="notice error">{error}</p>
      ) : !videos ? (
        <p className="notice loading">
          <span className="spinner" />
          動画のリストを集めています…（初めてのチャンネルは数秒かかります）
        </p>
      ) : playable ? null : (
        <p className="notice error">
          出題できる動画が{count}本です。{needed}本以上になるように設定を変えてください。
        </p>
      )}
      <button
        type="button"
        className="primary large"
        disabled={!videos || !playable}
        onClick={() => videos && onStart(videos)}
      >
        スタート
      </button>
    </div>
  )

  return (
    <div className="split">
      <aside className="split-side">
        <h1>
          <ChannelLabel channel={channel} />
        </h1>
        {wide && start}
        <ul className="link-list side-links">
          <li>
            <CopyLink url={channelUrl(channel, settings)} className="link-item" icon={<LinkIcon />} />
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
        <h2 className="visually-hidden">設定</h2>
        {/* お試し用の1問だけ出題する設定が優先する */}
        <fieldset className="setting-group" disabled={settings.trial}>
          <legend>出題数</legend>
          {COUNTS.map(([value, label]) => (
            <label key={value} className="setting-row">
              <input
                type="radio"
                name="count"
                checked={settings.count === value}
                onChange={() => set({ count: value })}
              />
              {label}
              {value === 'all' && videos && `（${count}問）`}
            </label>
          ))}
          {settings.trial && (
            <p className="setting-note">配信者向け ＞ 1問だけ出題（お試し用） がONになっています。</p>
          )}
        </fieldset>

        <fieldset className="setting-group">
          <legend>出題する種類</legend>
          {TYPES.map(([type, label]) => (
            <label key={type} className="setting-row">
              <input
                type="checkbox"
                checked={settings.types.includes(type)}
                onChange={() => toggleType(type)}
              />
              {label}
              {videos && <small>{videos.filter((v) => v.type === type).length}本</small>}
            </label>
          ))}
        </fieldset>

        <fieldset className="setting-group">
          <legend>出題の偏り</legend>
          {BIASES.map(([bias, label]) => (
            <label key={bias} className="setting-row">
              <input
                type="radio"
                name="bias"
                checked={settings.bias === bias}
                onChange={() => set({ bias })}
              />
              {label}
            </label>
          ))}
        </fieldset>

        <fieldset className="setting-group">
          <legend>出題の順番</legend>
          {ORDERS.map(([order, label]) => (
            <label key={order} className="setting-row">
              <input
                type="radio"
                name="order"
                checked={settings.order === order}
                onChange={() => set({ order })}
              />
              {label}
            </label>
          ))}
        </fieldset>

        <fieldset className="setting-group">
          <legend>その他</legend>
          <label className="setting-row">
            <input
              type="checkbox"
              checked={settings.showBrackets}
              onChange={(event) => set({ showBrackets: event.target.checked })}
            />
            {SHOW_BRACKETS}
          </label>
          <WordSetting
            label="指定した言葉を含む動画を出題しない"
            placeholder="朝活、雑談"
            filter={settings.excludeWord}
            onChange={(excludeWord) => set({ excludeWord })}
          />
          <WordSetting
            label="指定した言葉を含む動画を出題する"
            placeholder="コラボ、凸"
            filter={settings.includeWord}
            onChange={(includeWord) => set({ includeWord })}
          />
          <label className="setting-row">
            <input
              type="checkbox"
              checked={settings.excludeDated}
              onChange={(event) => set({ excludeDated: event.target.checked })}
            />
            {EXCLUDE_DATED}
          </label>
          <label className="setting-row">
            <input
              type="checkbox"
              checked={settings.includeFirst}
              onChange={(event) => set({ includeFirst: event.target.checked })}
            />
            {INCLUDE_FIRST}
          </label>
          <label className="setting-row">
            <input
              type="checkbox"
              checked={settings.popular}
              onChange={(event) => set({ popular: event.target.checked })}
            />
            {POPULAR}
          </label>
        </fieldset>

        <fieldset className="setting-group">
          <legend>配信者向け</legend>
          <label className="setting-row">
            <input
              type="checkbox"
              checked={settings.commentSpace}
              onChange={(event) => set({ commentSpace: event.target.checked })}
            />
            コメントを表示するスペースを空ける
          </label>
          <label className="setting-row">
            <input
              type="checkbox"
              checked={settings.faceSpace}
              onChange={(event) => set({ faceSpace: event.target.checked })}
            />
            あなたがいるためのスペースを空ける
          </label>
          <label className="setting-row">
            <input
              type="checkbox"
              checked={settings.trial}
              onChange={(event) => set({ trial: event.target.checked })}
            />
            1問だけ出題（お試し用）
          </label>
        </fieldset>

        {!wide && start}
      </section>
    </div>
  )
}

type WordSettingProps = {
  label: string
  placeholder: string
  filter: WordFilter
  onChange: (filter: WordFilter) => void
}

/** 言葉による絞り込みのオン・オフと、言葉の入力欄 */
function WordSetting({ label, placeholder, filter, onChange }: WordSettingProps) {
  return (
    <>
      <label className="setting-row">
        <input
          type="checkbox"
          checked={filter.on}
          onChange={(event) => onChange({ ...filter, on: event.target.checked })}
        />
        {label}
      </label>
      {filter.on && (
        <div className="setting-words">
          <input
            type="text"
            value={filter.word}
            placeholder={placeholder}
            aria-label={label}
            onChange={(event) => onChange({ ...filter, word: event.target.value })}
          />
        </div>
      )}
    </>
  )
}
