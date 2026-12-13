import type { ApiError, ApiErrorCode, Channel, ChannelVideos } from '../shared/types.ts'

const MESSAGES: Record<ApiErrorCode, string> = {
  invalid_input: '@ハンドル、チャンネルのURL、動画のURLのどれかを入力してください。',
  custom_url: 'この形式のURLには対応していません。「@」で始まるハンドルを入力してください。',
  not_found: 'チャンネルが見つかりませんでした。',
  blocked: 'このチャンネルでは遊べません。',
  quota_exceeded:
    '新しいチャンネルの受付は、本日分が終了しました。夕方（17時ごろ）に再開します。',
  upstream_error: 'YouTubeからデータを取得できませんでした。少し待ってからもう一度お試しください。',
}

async function get<T>(path: string, signal: AbortSignal): Promise<T> {
  let code: ApiErrorCode = 'upstream_error'
  try {
    const response = await fetch(path, { signal })
    if (response.ok) return (await response.json()) as T
    code = ((await response.json()) as ApiError).error
  } catch (error) {
    if (signal.aborted) throw error
  }
  throw new Error(MESSAGES[code] ?? MESSAGES.upstream_error)
}

export const fetchChannel = (query: string, signal: AbortSignal) =>
  get<Channel>(`/api/channel?${new URLSearchParams({ q: query })}`, signal)

export const fetchVideos = (id: string, signal: AbortSignal) =>
  get<ChannelVideos>(`/api/videos?${new URLSearchParams({ id })}`, signal)
