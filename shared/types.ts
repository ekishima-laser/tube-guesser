export type VideoType = 'video' | 'short' | 'live'

export type Video = {
  id: string
  title: string
  /** ISO 8601 */
  publishedAt: string
  type: VideoType
}

export type Channel = {
  id: string
  /** 「@」付き。設定されていないチャンネルでは null */
  handle: string | null
  title: string
  icon: string
}

export type ChannelVideos = {
  channel: Channel
  /** 新しい順 */
  videos: Video[]
  /** 続きを取得して本数を増やせる */
  more: boolean
}

/** 本数を増やした結果 */
export type MoreVideos = {
  /** 新しい順。増やせなかったときは null */
  videos: Video[] | null
  /** 続けて呼び出すと、さらに増やせる */
  more: boolean
}

export type ApiErrorCode =
  | 'invalid_input'
  | 'custom_url'
  | 'not_found'
  | 'blocked'
  | 'quota_exceeded'
  | 'upstream_error'

export type ApiError = { error: ApiErrorCode }
