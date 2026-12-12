import { beforeEach, expect, test, vi } from 'vitest'
import type { Channel, Video, VideoType } from '../shared/types.ts'
import { findChannel, getChannelVideos, type Store } from './channels.ts'
import { YouTubeError, type YouTube } from './youtube.ts'

const DAY = 24 * 60 * 60 * 1000
const NOW = Date.parse('2026-01-01T00:00:00Z')
const ID = 'UC' + 'a'.repeat(22)
const CHANNEL: Channel = { id: ID, handle: '@Example', title: 'Example', icon: '' }

/** start から step 間隔で過去にさかのぼる動画を作る */
const series = (type: VideoType, count: number, start: number, step: number): Video[] =>
  Array.from({ length: count }, (_, i) => ({
    id: `${type}-${start}-${i}`,
    title: '',
    publishedAt: new Date(start - i * step).toISOString(),
    type,
  }))

let uploads: Record<VideoType, Video[]>
let data: Map<string, string>
let store: Store
let youtube: YouTube

beforeEach(() => {
  uploads = { video: [], short: [], live: [] }
  data = new Map()
  store = {
    get: async (key) => data.get(key) ?? null,
    put: vi.fn(async (key: string, value: unknown) => void data.set(key, value as string)),
  }
  youtube = {
    findChannel: vi.fn(async () => CHANNEL),
    findChannelIdByVideo: vi.fn(async () => ID),
    listVideos: vi.fn(async (_id: string, type: VideoType, token?: string) => {
      const start = Number(token ?? 0)
      const end = start + 50
      return {
        videos: uploads[type].slice(start, end),
        nextPageToken: end < uploads[type].length ? String(end) : undefined,
      }
    }),
  }
})

const load = (now = NOW) => getChannelVideos(youtube, store, ID, now)

test('種類ごとに300本を確保し、残りを新しい順に埋めて1,000本を取得する', async () => {
  uploads.video = series('video', 3000, NOW, DAY)
  uploads.short = series('short', 3000, NOW - 1, DAY / 4)
  uploads.live = series('live', 30, NOW - 2, DAY)
  // 通常300 + Shorts 300 + ライブ30 を確保し、残り370本は新しい順。Shortsが670本目でも通常の301本目より新しい
  const expected = [
    ...uploads.video.slice(0, 300),
    ...uploads.short.slice(0, 670),
    ...uploads.live,
  ].sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt))

  expect((await load())?.videos).toEqual(expected)
  expect(vi.mocked(youtube.listVideos).mock.calls.length).toBeLessThanOrEqual(23)
})

test('1種類だけのチャンネルでも1,000本まで取得する', async () => {
  uploads.video = series('video', 3000, NOW, DAY)
  expect((await load())?.videos).toEqual(uploads.video.slice(0, 1000))
})

test('動画がないチャンネルは空のリストになる', async () => {
  expect((await load())?.videos).toEqual([])
})

test('保存から7日未満はAPIを呼ばない', async () => {
  uploads.video = series('video', 10, NOW, DAY)
  const first = await load()
  vi.mocked(youtube.listVideos).mockClear()

  expect(await load(NOW + 7 * DAY - 1)).toEqual(first)
  expect(youtube.listVideos).not.toHaveBeenCalled()
})

test('7日たつと新着を加え、有効期限は最初の取得から30日のままにする', async () => {
  uploads.video = series('video', 200, NOW, DAY)
  await load()
  vi.mocked(youtube.listVideos).mockClear()

  const later = NOW + 8 * DAY
  uploads.video = [...series('video', 2, later, DAY), ...uploads.video]
  expect((await load(later))?.videos).toEqual(uploads.video)
  expect(youtube.listVideos).toHaveBeenCalledTimes(3)
  expect(store.put).toHaveBeenLastCalledWith(`channel:${ID}`, expect.any(String), {
    expiration: (NOW + 30 * DAY) / 1000,
  })
})

test('新着の取得に失敗したら保存データを返す', async () => {
  uploads.video = series('video', 10, NOW, DAY)
  const first = await load()
  vi.mocked(youtube.listVideos).mockRejectedValue(new YouTubeError('quota_exceeded', ''))

  expect(await load(NOW + 8 * DAY)).toEqual(first)
})

test('未取得のチャンネルでクォータを超えたらエラーになる', async () => {
  vi.mocked(youtube.listVideos).mockRejectedValue(new YouTubeError('quota_exceeded', ''))
  await expect(load()).rejects.toMatchObject({ code: 'quota_exceeded' })
})

test('KVに書き込めなくても動画を返す', async () => {
  uploads.video = series('video', 10, NOW, DAY)
  vi.mocked(store.put).mockRejectedValue(new Error('limit'))
  vi.spyOn(console, 'error').mockImplementation(() => {})
  expect((await load())?.videos).toHaveLength(10)
})

test('取得済みのチャンネルは、大文字小文字が違ってもAPIを呼ばずに特定する', async () => {
  await load()
  vi.mocked(youtube.findChannel).mockClear()

  const found = await findChannel(youtube, store, { kind: 'handle', value: '@EXAMPLE' })
  expect(found).toEqual(CHANNEL)
  expect(youtube.findChannel).not.toHaveBeenCalled()
})
