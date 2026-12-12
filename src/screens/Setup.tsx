import { useEffect, useState } from 'react'
import type { Channel, Video, VideoType } from '../../shared/types.ts'
import { fetchVideos } from '../api.ts'
import { listCandidates, QUESTION_COUNT } from '../game/questions.ts'
import type { Bias, Settings } from '../game/settings.ts'
import { channelUrl } from '../share.ts'
import { ChannelLabel } from './ChannelLabel.tsx'
import { CopyLink } from './CopyLink.tsx'

type Props = {
  channel: Channel
  settings: Settings
  onChange: (settings: Settings) => void
  onStart: (videos: Video[]) => void
}

const TYPES: [VideoType, string][] = [
  ['video', '通常動画'],
  ['short', 'Shorts'],
  ['live', 'ライブ配信'],
]
const BIASES: [Bias, string][] = [
  ['even', '均等'],
  ['recent', '最近の動画が多め'],
  ['old', '古い動画が多め'],
]

export function Setup({ channel, settings, onChange, onStart }: Props) {
  const [videos, setVideos] = useState<Video[] | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    fetchVideos(channel.id, controller.signal).then(
      (data) => setVideos(data.videos),
      (reason: Error) => {
        if (!controller.signal.aborted) setError(reason.message)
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
  const playable = count >= QUESTION_COUNT

  return (
    <>
      <section className="card confirm">
        <ChannelLabel channel={channel} />
        <CopyLink url={channelUrl(channel)} />
      </section>

      <h1>設定</h1>
      <div className="settings">
        <fieldset>
          <legend>出題する種類</legend>
          <div className="options">
            {TYPES.map(([type, label]) => (
              <label key={type} className="option">
                <input
                  type="checkbox"
                  checked={settings.types.includes(type)}
                  onChange={() => toggleType(type)}
                />
                {label}
                {videos && <small>{videos.filter((v) => v.type === type).length}本</small>}
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend>出題の偏り</legend>
          <div className="options">
            {BIASES.map(([bias, label]) => (
              <label key={bias} className="option">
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

        <fieldset>
          <legend>その他</legend>
          <div className="options">
            <label className="option">
              <input
                type="checkbox"
                checked={settings.includeFirst}
                onChange={(event) => set({ includeFirst: event.target.checked })}
              />
              最初の動画を必ず出題する
            </label>
            <label className="option">
              <input
                type="checkbox"
                checked={settings.excludeDated}
                onChange={(event) => set({ excludeDated: event.target.checked })}
              />
              タイトルに日付がある動画を出題しない
            </label>
          </div>
        </fieldset>
      </div>

      <div className="start" aria-live="polite">
        {error ? (
          <p className="notice error">{error}</p>
        ) : !videos ? (
          <p className="notice">動画のリストを集めています…（初めてのチャンネルは数秒かかります）</p>
        ) : playable ? (
          <p className="notice">
            {count}本の中から{QUESTION_COUNT}問出題します。
          </p>
        ) : (
          <p className="notice error">
            出題できる動画が{count}本です。{QUESTION_COUNT}本以上になるように設定を変えてください。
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
    </>
  )
}
