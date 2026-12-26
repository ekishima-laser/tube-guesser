import { useEffect, useState, type FormEvent } from 'react'
import type { Channel } from '../../shared/types.ts'
import { fetchChannel } from '../api.ts'
import { siteUrl } from '../platform.ts'
import { loadRecent, removeRecent } from '../recent.ts'
import { ChannelLabel } from './ChannelLabel.tsx'
import { CloseIcon, SearchIcon } from './icons.tsx'

type Props = { initialQuery: string; onChoose: (channel: Channel) => void }

type Lookup =
  | { state: 'idle' }
  | { state: 'loading' }
  | { state: 'error'; message: string }
  | { state: 'found'; channel: Channel }

export function Home({ initialQuery, onChoose }: Props) {
  const [text, setText] = useState(initialQuery)
  // 同じ文字列でも再検索できるよう、オブジェクトで持つ
  const [request, setRequest] = useState({ query: initialQuery })
  const [lookup, setLookup] = useState<Lookup>(
    initialQuery ? { state: 'loading' } : { state: 'idle' },
  )
  const [recent, setRecent] = useState(loadRecent)

  useEffect(() => {
    if (!request.query) return
    const controller = new AbortController()
    fetchChannel(request.query, controller.signal).then(
      (channel) => setLookup({ state: 'found', channel }),
      (error: Error) => {
        if (!controller.signal.aborted) setLookup({ state: 'error', message: error.message })
      },
    )
    return () => controller.abort()
  }, [request])

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!text.trim()) return
    setLookup({ state: 'loading' })
    setRequest({ query: text })
  }

  return (
    <div className="home">
      <div className="home-main">
        <form className="search" onSubmit={submit}>
          <label htmlFor="query" className="visually-hidden">
            遊びたいチャンネル
          </label>
          <div className="search-row">
            <div className="search-field">
              <SearchIcon />
              <input
                id="query"
                value={text}
                onChange={(event) => setText(event.target.value)}
                placeholder="遊びたいチャンネルの @ハンドル または URL"
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
              />
            </div>
            <button type="submit" className="primary" disabled={lookup.state === 'loading'}>
              探す
            </button>
          </div>
          <p className="hint">動画のURLを貼り付けると、その動画のチャンネルで遊べます。</p>
          <p className="hint">
            <a href={siteUrl('/terms')} target="_blank">
              利用規約
            </a>
            と
            <a href={siteUrl('/privacy')} target="_blank">
              プライバシーポリシー
            </a>
            に同意のうえ、ご利用ください。
          </p>
        </form>

        <div aria-live="polite">
          {lookup.state === 'loading' && (
            <p className="notice loading">
              <span className="spinner" />
              チャンネルを探しています…
            </p>
          )}
          {lookup.state === 'error' && <p className="notice error">{lookup.message}</p>}
          {lookup.state === 'found' && (
            <section className="found">
              <ChannelLabel channel={lookup.channel} />
              <button type="button" className="primary" onClick={() => onChoose(lookup.channel)}>
                このチャンネルで遊ぶ
              </button>
            </section>
          )}
        </div>
      </div>

      {recent.length > 0 && (
        <section className="home-side">
          <h2>最近遊んだチャンネル</h2>
          <ul className="link-list recent">
            {recent.map((channel) => (
              <li key={channel.id}>
                <button type="button" className="link-item" onClick={() => onChoose(channel)}>
                  <ChannelLabel channel={channel} />
                </button>
                <button
                  type="button"
                  className="quiet remove"
                  aria-label={`${channel.title}を履歴から削除`}
                  title="履歴から削除"
                  onClick={() => setRecent(removeRecent(channel.id))}
                >
                  <CloseIcon />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
