import type { ApiErrorCode } from '../shared/types.ts'

export type ChannelInput =
  | { kind: 'id'; value: string }
  | { kind: 'handle'; value: string }
  | { kind: 'video'; value: string }
  | { kind: 'error'; value: Extract<ApiErrorCode, 'invalid_input' | 'custom_url'> }

const CHANNEL_ID = /^UC[\w-]{22}$/
const VIDEO_ID = /^[\w-]{11}$/
const HANDLE = /^@[\p{L}\p{M}\p{N}_.·-]{1,100}$/u

const INVALID: ChannelInput = { kind: 'error', value: 'invalid_input' }

export const isChannelId = (value: string) => CHANNEL_ID.test(value)

const asHandle = (value: string): ChannelInput =>
  HANDLE.test(value) ? { kind: 'handle', value } : INVALID

const asVideo = (value: string | null | undefined): ChannelInput =>
  value && VIDEO_ID.test(value) ? { kind: 'video', value } : INVALID

export function parseChannelInput(raw: string): ChannelInput {
  const text = raw.trim().replace(/^＠/, '@')
  if (text.startsWith('@')) return asHandle(text)
  if (isChannelId(text)) return { kind: 'id', value: text }

  let url: URL
  let path: string[]
  try {
    url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`)
    path = url.pathname.split('/').filter(Boolean).map(decodeURIComponent)
  } catch {
    return INVALID
  }

  const host = url.hostname.replace(/^(www|m|music)\./, '')
  if (host === 'youtu.be') return asVideo(path[0])
  if (host !== 'youtube.com') return INVALID

  const [first = '', second = ''] = path
  if (first.startsWith('@')) return asHandle(first)
  switch (first) {
    case 'channel':
      return isChannelId(second) ? { kind: 'id', value: second } : INVALID
    case 'watch':
      return asVideo(url.searchParams.get('v'))
    case 'shorts':
    case 'live':
      return asVideo(second)
    case 'c':
    case 'user':
      return { kind: 'error', value: 'custom_url' }
    default:
      return INVALID
  }
}
