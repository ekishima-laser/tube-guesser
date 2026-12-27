export type VideoType = 'video' | 'short' | 'live'

export type Video = {
  id: string
  title: string
  /** ISO 8601 */
  publishedAt: string
  type: VideoType
  /** 未取得のときは省く。取得できなかった（非公開・削除済みなど）ときは null */
  details?: VideoDetails | null
}

export type VideoDetails = {
  viewCount: number
  /** 秒。配信中・配信予定は0 */
  duration: number
  /** 再生できる国（allowed）か、できない国（blocked）の地域コード。制限がなければ省く */
  regionRestriction?: { allowed?: string[]; blocked?: string[] }
  ageRestricted: boolean
  madeForKids: boolean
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
  /** /api/more-videos で、本数を増やすか詳細を補える */
  more: boolean
}

/** 本数を増やしたり詳細を補ったりした結果 */
export type MoreVideos = {
  /** 新しい順。増やす余裕がないときや、失敗したときは null */
  videos: Video[] | null
  /** 続けて呼び出すと、さらに増やすか補える */
  more: boolean
}

export type ApiErrorCode =
  | 'invalid_input'
  | 'custom_url'
  | 'not_found'
  | 'blocked'
  | 'quota_exceeded'
  | 'client_limit'
  | 'upstream_error'

export type ApiError = { error: ApiErrorCode }
