import type { ApiErrorCode, Channel, Video, VideoType } from '../shared/types.ts'

const ENDPOINT = 'https://www.googleapis.com/youtube/v3/'

export class YouTubeError extends Error {
  readonly code: ApiErrorCode
  constructor(code: ApiErrorCode, detail: string) {
    super(detail)
    this.code = code
  }
}

export type VideoPage = { videos: Video[]; nextPageToken?: string }

export type YouTube = {
  findChannel(by: { id: string } | { forHandle: string }): Promise<Channel | null>
  findChannelIdByVideo(videoId: string): Promise<string | null>
  /** 新しい順に最大50件。再生リストがないときは空を返す */
  listVideos(channelId: string, type: VideoType, pageToken?: string): Promise<VideoPage>
}

const PLAYLIST_PREFIX: Record<VideoType, string> = {
  video: 'UULF',
  short: 'UUSH',
  live: 'UULV',
}

type ChannelsResponse = {
  items?: {
    id: string
    snippet: {
      title: string
      customUrl?: string
      thumbnails: Record<string, { url: string } | undefined>
    }
  }[]
}
type VideosResponse = { items?: { snippet: { channelId: string } }[] }
type PlaylistItemsResponse = {
  items?: {
    snippet: { title: string }
    contentDetails: { videoId: string; videoPublishedAt?: string }
  }[]
  nextPageToken?: string
}
type ErrorResponse = { error?: { message?: string; errors?: { reason?: string }[] } }

const QUOTA_REASONS = ['quotaExceeded', 'dailyLimitExceeded', 'rateLimitExceeded']

export function createYouTube(apiKey: string): YouTube {
  /** 1回の呼び出しで1ユニット消費する。404は null を返す */
  async function call<T>(resource: string, params: Record<string, string>): Promise<T | null> {
    const response = await fetch(`${ENDPOINT}${resource}?${new URLSearchParams(params)}`, {
      headers: { 'X-Goog-Api-Key': apiKey },
    })
    if (response.ok) return response.json<T>()
    if (response.status === 404) return null

    const body: ErrorResponse = await response.json<ErrorResponse>().catch(() => ({}))
    const reason = body.error?.errors?.[0]?.reason ?? ''
    const isQuota = response.status === 429 || QUOTA_REASONS.includes(reason)
    throw new YouTubeError(
      isQuota ? 'quota_exceeded' : 'upstream_error',
      `${resource}: ${response.status} ${reason} ${body.error?.message ?? ''}`,
    )
  }

  return {
    async findChannel(by) {
      const data = await call<ChannelsResponse>('channels', {
        ...by,
        part: 'snippet',
        fields: 'items(id,snippet(title,customUrl,thumbnails))',
      })
      const item = data?.items?.[0]
      if (!item) return null
      const { title, customUrl, thumbnails } = item.snippet
      return {
        id: item.id,
        handle: customUrl?.startsWith('@') ? customUrl : null,
        title,
        icon: (thumbnails.medium ?? thumbnails.default)?.url ?? '',
      }
    },

    async findChannelIdByVideo(videoId) {
      const data = await call<VideosResponse>('videos', {
        id: videoId,
        part: 'snippet',
        fields: 'items(snippet(channelId))',
      })
      return data?.items?.[0]?.snippet.channelId ?? null
    },

    async listVideos(channelId, type, pageToken) {
      const data = await call<PlaylistItemsResponse>('playlistItems', {
        playlistId: PLAYLIST_PREFIX[type] + channelId.slice(2),
        part: 'snippet,contentDetails',
        maxResults: '50',
        fields: 'items(snippet(title),contentDetails(videoId,videoPublishedAt)),nextPageToken',
        ...(pageToken && { pageToken }),
      })
      const videos: Video[] = []
      for (const { snippet, contentDetails } of data?.items ?? []) {
        // 非公開・削除済みの動画には投稿日がない
        if (!contentDetails.videoPublishedAt) continue
        videos.push({
          id: contentDetails.videoId,
          title: snippet.title,
          publishedAt: contentDetails.videoPublishedAt,
          type,
        })
      }
      return { videos, nextPageToken: data?.nextPageToken }
    },
  }
}
