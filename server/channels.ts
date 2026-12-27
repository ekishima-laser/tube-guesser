import type { Channel, ChannelVideos, MoreVideos, Video } from '../shared/types.ts'
import {
  addDetails,
  addLatest,
  collect,
  inheritDetails,
  MAX_CALLS,
  selectVideos,
  type Cursor,
} from './collect.ts'
import type { ChannelInput } from './input.ts'
import { hasRoom, type Usage } from './quota.ts'
import { LimitError, YouTubeError, type YouTube } from './youtube.ts'

const MINUTE = 60 * 1000
const DAY = 24 * 60 * MINUTE
const REFRESH_AFTER = 7 * DAY
/** YouTube APIの規約上、30日を超えて保存できない */
const KEEP_FOR = 30 * DAY
/** 最初に取得する本数 */
const FIRST_LIMIT = 1000
/** クォータに余裕があるときに増やす本数 */
const MAX_VIDEOS = 2000
/** 続きの読み込み位置を使える時間。ページトークンの有効期限は公開されていないため、取得直後に限る */
const CURSOR_TTL = 10 * MINUTE

type ChannelRecord = {
  channel: Channel
  /** 取得した動画。続きを読むために、選ばれなかった分も含むことがある */
  videos: Video[]
  /** 遊ぶときに選ぶ本数 */
  limit: number
  /** 続きの読み込み位置。ないときは、これ以上増やさない */
  cursor?: Cursor
  /** 全体を取得した時刻 */
  createdAt: number
  /** 最後に新着を取得した時刻 */
  refreshedAt: number
}

const playable = (record: ChannelRecord) => selectVideos(record.videos, record.limit)

const lacksDetails = (record: ChannelRecord) =>
  playable(record).some((video) => video.details === undefined)

const hasMore = (record: ChannelRecord) => !!record.cursor || lacksDetails(record)

const toResponse = (record: ChannelRecord): ChannelVideos => ({
  channel: record.channel,
  videos: playable(record),
  more: hasMore(record),
})

export type Store = Pick<KVNamespace, 'put'> & {
  get(key: string): Promise<string | null>
}

const recordKey = (id: string) => `channel:${id}`
const handleKey = (handle: string) => `handle:${handle.toLowerCase()}`

async function readRecord(store: Store, id: string): Promise<ChannelRecord | null> {
  const text = await store.get(recordKey(id))
  return text ? (JSON.parse(text) as ChannelRecord) : null
}

async function save(store: Store, key: string, value: string, createdAt: number, now: number) {
  // KVの有効期限は60秒以上先でなければならない
  const expiration = Math.ceil(Math.max(createdAt + KEEP_FOR, now + 61_000) / 1000)
  try {
    await store.put(key, value, { expiration })
  } catch (error) {
    // 書き込み上限に達しても、取得したデータでそのまま遊べるようにする
    console.error('KV put failed', error)
  }
}

/**
 * チャンネルの情報と、FIRST_LIMIT 本を選べるだけの動画を取得して保存する。チャンネルがなければ null。
 * previous にある動画の詳細は引き継ぐ
 */
async function fetchRecord(
  youtube: YouTube,
  store: Store,
  id: string,
  now: number,
  previous: Video[] = [],
): Promise<ChannelRecord | null> {
  const channel = await youtube.findChannel({ id })
  if (!channel) return null
  const budget = { calls: MAX_CALLS }
  const collected = await collect(youtube, id, FIRST_LIMIT, budget)
  const videos = inheritDetails(collected.videos, previous)
  const record: ChannelRecord = {
    channel,
    videos: await addDetails(youtube, videos, FIRST_LIMIT, budget),
    limit: FIRST_LIMIT,
    cursor: collected.cursor,
    createdAt: now,
    refreshedAt: now,
  }
  await Promise.all([
    save(store, recordKey(id), JSON.stringify(record), now, now),
    channel.handle && save(store, handleKey(channel.handle), id, now, now),
  ])
  return record
}

export async function findChannel(
  youtube: YouTube,
  store: Store,
  input: Exclude<ChannelInput, { kind: 'error' }>,
): Promise<Channel | null> {
  let id: string | null
  if (input.kind === 'id') id = input.value
  else if (input.kind === 'handle') id = await store.get(handleKey(input.value))
  else {
    id = await youtube.findChannelIdByVideo(input.value)
    if (!id) return null
  }

  const record = id ? await readRecord(store, id) : null
  if (record) return record.channel
  return youtube.findChannel(id ? { id } : { forHandle: input.value })
}

export async function getChannelVideos(
  youtube: YouTube,
  store: Store,
  id: string,
  now = Date.now(),
): Promise<ChannelVideos | null> {
  const record = await readRecord(store, id)

  if (!record) {
    const created = await fetchRecord(youtube, store, id, now)
    return created && toResponse(created)
  }

  if (now - record.refreshedAt < REFRESH_AFTER) return toResponse(record)

  try {
    const budget = { calls: MAX_CALLS }
    const latest = await addLatest(youtube, id, record.videos, record.refreshedAt, budget)
    // 続きの読み込み位置はもう使えないので、選ばれた動画だけを残す
    const videos = selectVideos(latest, record.limit)
    const updated: ChannelRecord = {
      ...record,
      videos: await addDetails(youtube, videos, record.limit, budget),
      refreshedAt: now,
    }
    await save(store, recordKey(id), JSON.stringify(updated), record.createdAt, now)
    return toResponse(updated)
  } catch (error) {
    if (!(error instanceof YouTubeError)) throw error
    console.error('refresh failed', error.message)
    return toResponse(record)
  }
}

const NOTHING: MoreVideos = { videos: null, more: false }

/**
 * 遊ぶ動画に詳細が未取得のものがあれば、まず詳細を補う。
 * なければ、クォータに余裕があるときに動画を MAX_VIDEOS 本まで増やす。増やせないときは videos を null にする。
 * 取得の直後なら続きから読む。時間がたっていれば最初から取り直し、続きは次の呼び出しで読む（more を true にする）。
 * 取得に失敗したら、以後は増やさない。失敗はまれで、やり直しても同じ理由で失敗しやすいため。
 */
export async function extendChannelVideos(
  youtube: YouTube,
  store: Store,
  usage: Usage,
  id: string,
  now = Date.now(),
): Promise<MoreVideos> {
  const record = await readRecord(store, id)
  if (!record) return NOTHING
  if (lacksDetails(record)) {
    const videos = await addDetails(youtube, record.videos, record.limit, { calls: MAX_CALLS })
    // 1本も補えなかったときは保存しない。すぐにはやり直さない
    if (videos.every((video, i) => video === record.videos[i])) {
      return { videos: playable(record), more: false }
    }
    const completed: ChannelRecord = { ...record, videos }
    await save(store, recordKey(id), JSON.stringify(completed), record.createdAt, now)
    // 上限まで呼んでも補えなかったのは失敗したときなので、すぐにはやり直さない
    return { videos: playable(completed), more: !!completed.cursor }
  }
  // 前の応答を受け取った画面にも、今の結果を返す
  if (!record.cursor) return { videos: playable(record), more: false }
  if (!(await hasRoom(usage, now))) return NOTHING

  try {
    if (now - record.createdAt > CURSOR_TTL) {
      const created = await fetchRecord(youtube, store, id, now, record.videos)
      return created ? { videos: playable(created), more: hasMore(created) } : NOTHING
    }

    const budget = { calls: MAX_CALLS }
    const { videos } = await collect(youtube, id, MAX_VIDEOS, budget, {
      videos: record.videos,
      cursor: record.cursor,
    })
    const selected = selectVideos(videos, MAX_VIDEOS)
    const extended: ChannelRecord = {
      ...record,
      videos: await addDetails(youtube, selected, MAX_VIDEOS, budget),
      limit: MAX_VIDEOS,
      cursor: undefined,
    }
    await save(store, recordKey(id), JSON.stringify(extended), record.createdAt, now)
    return { videos: extended.videos, more: lacksDetails(extended) }
  } catch (error) {
    // 利用者の上限に達しただけなので、ほかの利用者が増やせるようにしておく
    if (error instanceof LimitError) return NOTHING
    console.error('extend failed', error instanceof Error ? error.message : error)
    const finished: ChannelRecord = { ...record, cursor: undefined }
    await save(store, recordKey(id), JSON.stringify(finished), record.createdAt, now)
    return NOTHING
  }
}
