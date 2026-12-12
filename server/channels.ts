import type { Channel, ChannelVideos } from '../shared/types.ts'
import { collectAll, collectSince, mergeVideos } from './collect.ts'
import type { ChannelInput } from './input.ts'
import { YouTubeError, type YouTube } from './youtube.ts'

const DAY = 24 * 60 * 60 * 1000
const REFRESH_AFTER = 7 * DAY
/** YouTube APIの規約上、30日を超えて保存できない */
const KEEP_FOR = 30 * DAY

type ChannelRecord = ChannelVideos & {
  /** 全体を取得した時刻 */
  createdAt: number
  /** 最後に新着を取得した時刻 */
  refreshedAt: number
}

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
    const channel = await youtube.findChannel({ id })
    if (!channel) return null
    const videos = await collectAll(youtube, id)
    const created: ChannelRecord = { channel, videos, createdAt: now, refreshedAt: now }
    await Promise.all([
      save(store, recordKey(id), JSON.stringify(created), now, now),
      channel.handle && save(store, handleKey(channel.handle), id, now, now),
    ])
    return { channel, videos }
  }

  if (now - record.refreshedAt < REFRESH_AFTER) {
    return { channel: record.channel, videos: record.videos }
  }

  try {
    const latest = await collectSince(youtube, id, record.refreshedAt)
    const videos = mergeVideos(latest, record.videos)
    const updated: ChannelRecord = { ...record, videos, refreshedAt: now }
    await save(store, recordKey(id), JSON.stringify(updated), record.createdAt, now)
    return { channel: record.channel, videos }
  } catch (error) {
    if (!(error instanceof YouTubeError)) throw error
    console.error('refresh failed', error.message)
    return { channel: record.channel, videos: record.videos }
  }
}
