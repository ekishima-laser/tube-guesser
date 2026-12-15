import type { Channel, ChannelVideos, MoreVideos, Video } from '../shared/types.ts'
import { addLatest, collect, selectVideos, type Cursor } from './collect.ts'
import type { ChannelInput } from './input.ts'
import { hasRoom, type Usage } from './quota.ts'
import { YouTubeError, type YouTube } from './youtube.ts'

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

const toResponse = (record: ChannelRecord): ChannelVideos => ({
  channel: record.channel,
  videos: playable(record),
  more: !!record.cursor,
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

/** チャンネルの情報と、FIRST_LIMIT 本を選べるだけの動画を取得して保存する。チャンネルがなければ null */
async function fetchRecord(
  youtube: YouTube,
  store: Store,
  id: string,
  now: number,
): Promise<ChannelRecord | null> {
  const channel = await youtube.findChannel({ id })
  if (!channel) return null
  const { videos, cursor } = await collect(youtube, id, FIRST_LIMIT)
  const record: ChannelRecord = {
    channel,
    videos,
    limit: FIRST_LIMIT,
    cursor,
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
    const latest = await addLatest(youtube, id, record.videos, record.refreshedAt)
    // 続きの読み込み位置はもう使えないので、選ばれた動画だけを残す
    const videos = selectVideos(latest, record.limit)
    const updated: ChannelRecord = { ...record, videos, refreshedAt: now }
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
 * クォータに余裕があれば、動画を MAX_VIDEOS 本まで増やす。増やせないときは videos を null にする。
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
  if (!record.cursor) {
    // 増やす前の応答を受け取った画面にも、増やした結果を返す
    return { videos: record.limit === MAX_VIDEOS ? playable(record) : null, more: false }
  }
  if (!(await hasRoom(usage, now))) return NOTHING

  try {
    if (now - record.createdAt > CURSOR_TTL) {
      const created = await fetchRecord(youtube, store, id, now)
      return created ? { videos: playable(created), more: !!created.cursor } : NOTHING
    }

    const { videos } = await collect(youtube, id, MAX_VIDEOS, {
      videos: record.videos,
      cursor: record.cursor,
    })
    const extended: ChannelRecord = {
      ...record,
      videos: selectVideos(videos, MAX_VIDEOS),
      limit: MAX_VIDEOS,
      cursor: undefined,
    }
    await save(store, recordKey(id), JSON.stringify(extended), record.createdAt, now)
    return { videos: extended.videos, more: false }
  } catch (error) {
    console.error('extend failed', error instanceof Error ? error.message : error)
    const finished: ChannelRecord = { ...record, cursor: undefined }
    await save(store, recordKey(id), JSON.stringify(finished), record.createdAt, now)
    return NOTHING
  }
}
