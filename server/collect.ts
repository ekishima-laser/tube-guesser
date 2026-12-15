import type { Video, VideoType } from '../shared/types.ts'
import type { VideoPage, YouTube } from './youtube.ts'

/** 種類ごとに優先して確保する割合 */
const RESERVED_RATIO = 0.3
/**
 * 1回の呼び出しで読むページの上限。Cloudflareの無料枠では外部に送れるのが50回までのため、
 * チャンネル情報の取得と拠点への保存の分を残す。非公開・削除済みの動画が多いチャンネルで上限に達する
 */
const MAX_PAGES = 45

const TYPES: VideoType[] = ['video', 'short', 'live']

const reservedPerType = (limit: number) => Math.floor(limit * RESERVED_RATIO)

const time = (video: Video) => Date.parse(video.publishedAt)

/** 投稿日時はどれも同じ形式（ISO 8601）なので、並べ替えでは日時に直さず文字列のまま比べて処理を軽くする */
const newestFirst = (a: Video, b: Video) =>
  a.publishedAt < b.publishedAt ? 1 : a.publishedAt > b.publishedAt ? -1 : 0

/** 重複を除いて新しい順に並べる。同じ動画は先に渡したものを優先する */
function uniqueVideos(...lists: Video[][]): Video[] {
  const byId = new Map<string, Video>()
  for (const video of lists.flat()) {
    if (!byId.has(video.id)) byId.set(video.id, video)
  }
  return [...byId.values()].sort(newestFirst)
}

/** 新しい順に limit 本を選ぶ。種類ごとの枠を先に確保し、残りを新しい順に埋める */
export function selectVideos(videos: Video[], limit: number): Video[] {
  const sorted = videos.toSorted(newestFirst)
  const reserved = reservedPerType(limit)
  const counts: Record<VideoType, number> = { video: 0, short: 0, live: 0 }
  const selected = new Set<Video>()
  for (const video of sorted) {
    if (counts[video.type] < reserved) {
      counts[video.type]++
      selected.add(video)
    }
  }
  for (const video of sorted) {
    if (selected.size >= limit) break
    selected.add(video)
  }
  return sorted.filter((video) => selected.has(video))
}

/** 種類ごとの、続きの読み込み位置 */
export type Cursor = {
  type: VideoType
  /** 次のページ。なければその種類は最後まで読んだ */
  next?: string
  /** 取得済みの範囲で最も古い投稿日時 */
  reached: number
}[]

/** 取得したすべての動画（選ばれなかった分も含む）と、続きの読み込み位置（続きを読まないときはない） */
export type Collected = { videos: Video[]; cursor?: Cursor }

type Source = Cursor[number] & { videos: Video[] }

/**
 * 全種類を合わせて limit 本を選べるまで集める。from を渡すと、その続きから集める。
 * 残りの枠は、続きが最も新しい種類から読んで呼び出し回数を抑える。
 * 続きを読むときに抜けが出ないよう、選ばれなかった動画も返す。
 */
export async function collect(
  youtube: YouTube,
  channelId: string,
  limit: number,
  from?: Required<Collected>,
): Promise<Collected> {
  const reserved = reservedPerType(limit)
  let pages = 0
  const readNext = async (source: Source) => {
    pages++
    const page = await youtube.listVideos(channelId, source.type, source.next)
    source.videos.push(...page.videos)
    source.next = page.nextPageToken
    source.reached = Math.min(source.reached, reachedTime(page))
  }

  const sources = await Promise.all(
    TYPES.map(async (type) => {
      const saved = from?.cursor.find((c) => c.type === type)
      const source: Source = {
        type,
        videos: from?.videos.filter((v) => v.type === type) ?? [],
        next: saved?.next,
        reached: saved?.reached ?? Infinity,
      }
      if (!from) await readNext(source)
      while (source.next && source.videos.length < reserved && pages < MAX_PAGES) {
        await readNext(source)
      }
      return source
    }),
  )

  for (;;) {
    const source = sources.filter((s) => s.next).sort((a, b) => b.reached - a.reached)[0]
    if (!source || isSettled(sources, source.reached, limit)) break
    if (pages >= MAX_PAGES) {
      // 取れた分で確定し、続きは読まない
      for (const s of sources) s.next = undefined
      break
    }
    await readNext(source)
  }

  const videos = uniqueVideos(...sources.map((s) => s.videos))
  if (!sources.some((s) => s.next)) return { videos }
  return { videos, cursor: sources.map(({ type, next, reached }) => ({ type, next, reached })) }
}

/**
 * 選ぶ動画が確定したか。未取得の動画はすべて reached 以前なので、それより新しい動画で枠が埋まれば確定する。
 * 種類ごとの枠に入る本数と、枠からあふれた動画のうち reached 以後の本数を数える
 */
function isSettled(sources: Source[], reached: number, limit: number): boolean {
  const reserved = reservedPerType(limit)
  let settled = 0
  for (const { videos } of sources) {
    const newer = videos.filter((v) => time(v) >= reached).length
    settled += Math.min(videos.length, reserved) + Math.max(0, newer - reserved)
  }
  return settled >= limit
}

/**
 * since より後に投稿された動画を集めて stored に加える。
 * 読むページ数の上限で since まで届かなかった種類は、間が抜けないよう新着だけにする。
 */
export async function addLatest(
  youtube: YouTube,
  channelId: string,
  stored: Video[],
  since: number,
): Promise<Video[]> {
  let pages = 0
  const lists = await Promise.all(
    TYPES.map(async (type) => {
      const latest: Video[] = []
      let token: string | undefined
      do {
        pages++
        const page = await youtube.listVideos(channelId, type, token)
        latest.push(...page.videos)
        token = reachedTime(page) > since ? page.nextPageToken : undefined
      } while (token && pages < MAX_PAGES)
      return token ? latest : [...latest, ...stored.filter((v) => v.type === type)]
    }),
  )
  return uniqueVideos(...lists)
}

/** ページ内で最も古い投稿日時。すべて非公開のページでは続きを優先して読むよう無限大にする */
const reachedTime = (page: VideoPage) =>
  page.videos.length ? Math.min(...page.videos.map(time)) : Infinity
