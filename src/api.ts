import { quotaDay } from '../shared/quota.ts'
import type {
  ApiError,
  ApiErrorCode,
  Channel,
  ChannelVideos,
  MoreVideos,
} from '../shared/types.ts'
import { siteUrl } from './platform.ts'

const MESSAGES: Record<Exclude<ApiErrorCode, 'quota_exceeded'>, string> = {
  invalid_input: '@ハンドル、チャンネルのURL、動画のURLのどれかを入力してください。',
  custom_url: 'この形式のURLには対応していません。「@」で始まるハンドルを入力してください。',
  not_found: 'チャンネルが見つかりませんでした。',
  blocked: 'このチャンネルでは遊べません。',
  client_limit:
    '本日調べられるチャンネル数の上限に達しました。最近遊んだチャンネルなどは引き続き遊べます。',
  upstream_error: 'YouTubeからデータを取得できませんでした。少し待ってからもう一度お試しください。',
}

function messageOf(code: ApiErrorCode): string {
  if (code !== 'quota_exceeded') return MESSAGES[code] ?? MESSAGES.upstream_error
  // 再開はクォータがリセットされる時刻。夏時間かどうかで変わる
  const hour = new Date(quotaDay(Date.now()).resetAt).getHours()
  return `新しいチャンネルの受付は、本日分が終了しました。${hour}時ごろに再開します。`
}

async function get<T>(path: string, signal: AbortSignal): Promise<T> {
  let code: ApiErrorCode = 'upstream_error'
  try {
    const response = await fetch(siteUrl(path), { signal })
    if (response.ok) return (await response.json()) as T
    code = ((await response.json()) as ApiError).error
  } catch (error) {
    if (signal.aborted) throw error
  }
  throw new Error(messageOf(code))
}

export const fetchChannel = (query: string, signal: AbortSignal) =>
  get<Channel>(`/api/channel?${new URLSearchParams({ q: query })}`, signal)

export const fetchVideos = (id: string, signal: AbortSignal) =>
  get<ChannelVideos>(`/api/videos?${new URLSearchParams({ id })}`, signal)

export const fetchMoreVideos = (id: string, signal: AbortSignal) =>
  get<MoreVideos>(`/api/more-videos?${new URLSearchParams({ id })}`, signal)
