import type { Video, VideoType } from '../shared/types.ts'
import type { VideoPage, YouTube } from './youtube.ts'

export const MAX_VIDEOS = 1000
/** 種類ごとに優先して確保する本数 */
export const RESERVED_PER_TYPE = 300

const TYPES: VideoType[] = ['video', 'short', 'live']

const time = (video: Video) => Date.parse(video.publishedAt)

const newestFirst = (a: Video, b: Video) => time(b) - time(a)

/** 種類ごとの新しい順に、確保する枠に入る動画と、残りの枠を争う動画に分ける */
function split(videos: Video[]) {
  const reserved: Video[] = []
  const rest: Video[] = []
  for (const type of TYPES) {
    const sorted = videos.filter((v) => v.type === type).sort(newestFirst)
    reserved.push(...sorted.slice(0, RESERVED_PER_TYPE))
    rest.push(...sorted.slice(RESERVED_PER_TYPE))
  }
  return { reserved, rest }
}

/**
 * 重複を除き、新しい順に上限まで残す。種類ごとの枠を先に確保し、残りを新しい順に埋める。
 * 同じ動画は先に渡したものを優先する。
 */
export function mergeVideos(...lists: Video[][]): Video[] {
  const byId = new Map<string, Video>()
  for (const video of lists.flat()) {
    if (!byId.has(video.id)) byId.set(video.id, video)
  }
  const { reserved, rest } = split([...byId.values()])
  const filler = rest.sort(newestFirst).slice(0, MAX_VIDEOS - reserved.length)
  return [...reserved, ...filler].sort(newestFirst)
}

type Source = {
  type: VideoType
  videos: Video[]
  next?: string
  /** 取得済みの範囲で最も古い投稿日時 */
  reached: number
}

/** 全種類を合わせて上限まで集める。残りの枠は、続きが最も新しい種類から読んで呼び出し回数を抑える */
export async function collectAll(youtube: YouTube, channelId: string): Promise<Video[]> {
  const readNext = async (source: Source) => {
    const page = await youtube.listVideos(channelId, source.type, source.next)
    source.videos.push(...page.videos)
    source.next = page.nextPageToken
    source.reached = Math.min(source.reached, reachedTime(page))
  }

  const sources = await Promise.all(
    TYPES.map(async (type) => {
      const source: Source = { type, videos: [], reached: Infinity }
      do await readNext(source)
      while (source.next && source.videos.length < RESERVED_PER_TYPE)
      return source
    }),
  )

  for (;;) {
    const source = sources.filter((s) => s.next).sort((a, b) => b.reached - a.reached)[0]
    const videos = sources.flatMap((s) => s.videos)
    if (!source) return mergeVideos(videos)

    // 未取得の動画はすべて source.reached 以前なので、それより新しい動画で枠が埋まれば確定する
    const { reserved, rest } = split(videos)
    const settled = rest.filter((v) => time(v) >= source.reached).length
    if (reserved.length + settled >= MAX_VIDEOS) return mergeVideos(videos)
    await readNext(source)
  }
}

/** since より後に投稿された動画を含むページまでを集める */
export async function collectSince(
  youtube: YouTube,
  channelId: string,
  since: number,
): Promise<Video[]> {
  const lists = await Promise.all(
    TYPES.map(async (type) => {
      const videos: Video[] = []
      let token: string | undefined
      do {
        const page = await youtube.listVideos(channelId, type, token)
        videos.push(...page.videos)
        token = reachedTime(page) > since ? page.nextPageToken : undefined
      } while (token && videos.length < MAX_VIDEOS)
      return videos
    }),
  )
  return mergeVideos(...lists)
}

/** ページ内で最も古い投稿日時。すべて非公開のページでは続きを優先して読むよう無限大にする */
const reachedTime = (page: VideoPage) =>
  page.videos.length ? Math.min(...page.videos.map(time)) : Infinity
