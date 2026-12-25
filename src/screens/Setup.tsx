import { useEffect, useState } from 'react'
import type { Channel, Video, VideoType } from '../../shared/types.ts'
import { fetchMoreVideos, fetchVideos } from '../api.ts'
import { listCandidates, questionCount } from '../game/questions.ts'
import type { Settings, WordFilter } from '../game/settings.ts'
import { channelUrl } from '../share.ts'
import { ChannelLabel } from './ChannelLabel.tsx'
import { CopyLink } from './CopyLink.tsx'
import { Help } from './Help.tsx'
import { LinkIcon, SearchIcon } from './icons.tsx'
import { useWide } from './useWide.ts'
import {
  BIASES,
  COUNTS,
  EXCLUDE_DATED,
  HELP,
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
          <div className="setting-options">
            {COUNTS.map(([value, label]) => (
              <label key={value} className="setting-option">
                <input
                  type="radio"
                  name="count"
                  checked={settings.count === value}
                  onChange={() => set({ count: value })}
                />
                <span>
                  {label}
                  {value === 'all' && videos && <small>{count}問</small>}
                </span>
              </label>
            ))}
          </div>
          {settings.trial && (
            <p className="setting-note">配信者向け ＞ 1問だけ出題（お試し用） がONになっています。</p>
          )}
        </fieldset>

        <fieldset className="setting-group">
          <legend>出題する種類</legend>
          <div className="setting-options">
            {TYPES.map(([type, label]) => (
              <label key={type} className="setting-option">
                <input
                  type="checkbox"
                  checked={settings.types.includes(type)}
                  onChange={() => toggleType(type)}
                />
                <span>
                  {label}
                  {videos && <small>{videos.filter((v) => v.type === type).length}本</small>}
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className="setting-group">
          <legend>
            出題の偏り
            <Help about="出題の偏り" text={HELP.bias} />
          </legend>
          <div className="setting-options">
            {BIASES.map(([bias, label]) => (
              <label key={bias} className="setting-option">
                <input
                  type="radio"
                  name="bias"
                  checked={settings.bias === bias}
                  onChange={() => set({ bias })}
                />
                {label}
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className="setting-group">
          <legend>出題の順番</legend>
          <div className="setting-options">
            {ORDERS.map(([order, label]) => (
              <label key={order} className="setting-option">
                <input
                  type="radio"
                  name="order"
                  checked={settings.order === order}
                  onChange={() => set({ order })}
                />
                {label}
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className="setting-group">
          <legend>その他</legend>
          <CheckSetting
            label={SHOW_BRACKETS}
            checked={settings.showBrackets}
            onChange={(showBrackets) => set({ showBrackets })}
          />
          <CheckSetting
            label={POPULAR}
            help={HELP.popular}
            checked={settings.popular}
            onChange={(popular) => set({ popular })}
          />
          <WordSetting
            label="指定した言葉を含む動画を出題しない"
            help={HELP.excludeWord}
            placeholder="朝活、雑談"
            filter={settings.excludeWord}
            onChange={(excludeWord) => set({ excludeWord })}
          />
          <WordSetting
            label="指定した言葉を含む動画を出題する"
            help={HELP.includeWord}
            placeholder="コラボ、凸"
            filter={settings.includeWord}
            onChange={(includeWord) => set({ includeWord })}
          />
          <CheckSetting
            label={EXCLUDE_DATED}
            checked={settings.excludeDated}
            onChange={(excludeDated) => set({ excludeDated })}
          />
          <CheckSetting
            label={INCLUDE_FIRST}
            checked={settings.includeFirst}
            onChange={(includeFirst) => set({ includeFirst })}
          />
        </fieldset>

        <fieldset className="setting-group">
          <legend>配信者向け</legend>
          <CheckSetting
            label="コメントを表示するスペースを空ける"
            help={HELP.commentSpace}
            checked={settings.commentSpace}
            onChange={(commentSpace) => set({ commentSpace })}
          />
          <CheckSetting
            label="あなたがいるためのスペースを空ける"
            help={HELP.faceSpace}
            checked={settings.faceSpace}
            onChange={(faceSpace) => set({ faceSpace })}
          />
          <CheckSetting
            label="1問だけ出題（お試し用）"
            checked={settings.trial}
            onChange={(trial) => set({ trial })}
          />
        </fieldset>

        {!wide && start}
      </section>
    </div>
  )
}

type CheckSettingProps = {
  label: string
  help?: string
  checked: boolean
  onChange: (checked: boolean) => void
}

/** オン・オフの設定。help があれば「？」で説明を出す */
function CheckSetting({ label, help, checked, onChange }: CheckSettingProps) {
  return (
    <div className="setting-row">
      <label>
        <input
          type="checkbox"
          checked={checked}
          onChange={(event) => onChange(event.target.checked)}
        />
        {label}
      </label>
      {help && <Help about={label} text={help} />}
    </div>
  )
}

type WordSettingProps = {
  label: string
  help: string
  placeholder: string
  filter: WordFilter
  onChange: (filter: WordFilter) => void
}

/** 言葉による絞り込みのオン・オフと、言葉の入力欄 */
function WordSetting({ label, help, placeholder, filter, onChange }: WordSettingProps) {
  return (
    <>
      <CheckSetting
        label={label}
        help={help}
        checked={filter.on}
        onChange={(on) => onChange({ ...filter, on })}
      />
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
