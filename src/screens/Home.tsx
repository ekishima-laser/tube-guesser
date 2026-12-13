import { useEffect, useState, type FormEvent } from 'react'
import type { Channel } from '../../shared/types.ts'
import { fetchChannel } from '../api.ts'
import { loadRecent } from '../recent.ts'
import { ChannelLabel } from './ChannelLabel.tsx'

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
  const [recent] = useState(loadRecent)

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
    <>
      <section className="intro">
        <h1>その動画、いつ投稿された？</h1>
        <p>出題された動画を、チャンネルの投稿リストの中から見つけるゲームです。全5問。</p>
      </section>

      <form className="search" onSubmit={submit}>
        <label htmlFor="query">遊びたいチャンネル</label>
        <div className="search-row">
          <input
            id="query"
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder="@ハンドル または URL"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
          />
          <button type="submit" className="primary" disabled={lookup.state === 'loading'}>
            探す
          </button>
        </div>
        <p className="hint">動画のURLを貼り付けると、その動画のチャンネルで遊べます。</p>
        <p className="hint">
          <a href="/terms" target="_blank">
            利用規約
          </a>
          と
          <a href="/privacy" target="_blank">
            プライバシーポリシー
          </a>
          に同意のうえ、ご利用ください。
        </p>
      </form>

      <div aria-live="polite">
        {lookup.state === 'loading' && <p className="notice">チャンネルを探しています…</p>}
        {lookup.state === 'error' && <p className="notice error">{lookup.message}</p>}
        {lookup.state === 'found' && (
          <section className="card confirm">
            <ChannelLabel channel={lookup.channel} />
            <button type="button" className="primary" onClick={() => onChoose(lookup.channel)}>
              このチャンネルで遊ぶ
            </button>
          </section>
        )}
      </div>

      {recent.length > 0 && (
        <section>
          <h2>最近遊んだチャンネル</h2>
          <ul className="recent">
            {recent.map((channel) => (
              <li key={channel.id}>
                <button type="button" className="card" onClick={() => onChoose(channel)}>
                  <ChannelLabel channel={channel} />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  )
}
