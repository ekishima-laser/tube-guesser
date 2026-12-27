import { beforeEach, expect, test, vi } from 'vitest'
import type { Channel, Video, VideoDetails, VideoType } from '../shared/types.ts'
import { extendChannelVideos, findChannel, getChannelVideos, type Store } from './channels.ts'
import type { Usage } from './quota.ts'
import { LimitError, YouTubeError, type YouTube } from './youtube.ts'

const MINUTE = 60 * 1000
const DAY = 24 * 60 * MINUTE
const NOW = Date.parse('2026-01-01T00:00:00Z')
const ID = 'UC' + 'a'.repeat(22)
const CHANNEL: Channel = { id: ID, handle: '@Example', title: 'Example', icon: '' }
const DETAILS: VideoDetails = {
  viewCount: 100,
  duration: 60,
  ageRestricted: false,
  madeForKids: false,
}

/** start から step 間隔で過去にさかのぼる動画を作る。詳細は取得済みの形にする */
const series = (type: VideoType, count: number, start: number, step: number): Video[] =>
  Array.from({ length: count }, (_, i) => ({
    id: `${type}-${start}-${i}`,
    title: '',
    publishedAt: new Date(start - i * step).toISOString(),
    type,
    details: DETAILS,
  }))

/** 一覧のAPIが返す形。詳細を含まない */
const listed = (videos: Video[]) => videos.map((video) => ({ ...video, details: undefined }))

let uploads: Record<VideoType, Video[]>
let data: Map<string, string>
let store: Store
let youtube: YouTube
/** その日のクォータの使用量 */
let used: number
const usage: Usage = { get: async () => used, add: async () => {} }

beforeEach(() => {
  uploads = { video: [], short: [], live: [] }
  data = new Map()
  used = 0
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
        videos: listed(uploads[type].slice(start, end)),
        nextPageToken: end < uploads[type].length ? String(end) : undefined,
      }
    }),
    listDetails: vi.fn(async (ids: string[]) => new Map(ids.map((id) => [id, DETAILS]))),
  }
})

const load = (now = NOW) => getChannelVideos(youtube, store, ID, now)
const extend = (now: number) => extendChannelVideos(youtube, store, usage, ID, now)
const NOTHING = { videos: null, more: false }
const newest = (videos: Video[]) =>
  videos.sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt))
const saved = () => JSON.parse(data.get(`channel:${ID}`)!) as { videos: Video[] }

/** 通常動画とShortsが3,000本ずつ、ライブ配信が30本のチャンネル */
function bigChannel() {
  uploads.video = series('video', 3000, NOW, DAY)
  uploads.short = series('short', 3000, NOW - 1, DAY / 4)
  uploads.live = series('live', 30, NOW - 2, DAY)
}

/** 通常600 + Shorts 600 + ライブ30 を確保し、残り770本は新しい順。抜けなく続いている */
const twoThousand = () =>
  newest([...uploads.video.slice(0, 600), ...uploads.short.slice(0, 1370), ...uploads.live])

/** 非公開の動画が多いチャンネル。1ページに公開動画が5本しかない */
const sparsePages = async (_id: string, type: VideoType, token?: string) => {
  const start = Number(token ?? 0)
  const end = start + 5
  return {
    videos: listed(uploads[type].slice(start, end)),
    nextPageToken: end < uploads[type].length ? String(end) : undefined,
  }
}

test('種類ごとに300本を確保し、残りを新しい順に埋めて1,000本を取得する', async () => {
  bigChannel()
  // 通常300 + Shorts 300 + ライブ30 を確保し、残り370本は新しい順。Shortsが670本目でも通常の301本目より新しい
  const expected = [
    ...uploads.video.slice(0, 300),
    ...uploads.short.slice(0, 670),
    ...uploads.live,
  ]

  const loaded = await load()
  expect(loaded?.videos).toEqual(newest(expected))
  expect(loaded?.more).toBe(true)
  expect(vi.mocked(youtube.listVideos).mock.calls.length).toBeLessThanOrEqual(23)
})

test('取得の直後なら、続きを取得して2,000本にする', async () => {
  bigChannel()
  await load()
  vi.mocked(youtube.listVideos).mockClear()

  const extended = await extend(NOW + MINUTE)
  expect(extended).toEqual({ videos: twoThousand(), more: false })
  expect(vi.mocked(youtube.listVideos).mock.calls.length).toBeLessThanOrEqual(25)

  // 以後は保存データを返し、APIを呼ばない
  vi.mocked(youtube.listVideos).mockClear()
  expect(await load(NOW + DAY)).toMatchObject({ videos: extended.videos, more: false })
  expect(await extend(NOW + DAY)).toEqual(extended)
  expect(youtube.listVideos).not.toHaveBeenCalled()
})

test('クォータに余裕がなければ増やさない', async () => {
  bigChannel()
  await load()
  vi.mocked(youtube.listVideos).mockClear()
  used = 10_000

  expect(await extend(NOW + MINUTE)).toEqual(NOTHING)
  expect(youtube.listVideos).not.toHaveBeenCalled()
})

test('取得から10分を過ぎていたら、最初から取り直してから続きを取得する', async () => {
  bigChannel()
  await load()
  const later = NOW + DAY
  uploads.video = [...series('video', 2, later, MINUTE), ...uploads.video]
  vi.mocked(youtube.findChannel).mockClear()
  vi.mocked(youtube.listDetails).mockClear()

  // 取り直した1,000本には新着も入る。詳細は新着の分だけ取得する。保存期限は取り直した時点から数え直す
  const refetched = await extend(later)
  expect(refetched.more).toBe(true)
  expect(refetched.videos?.slice(0, 2)).toEqual(uploads.video.slice(0, 2))
  expect(youtube.findChannel).toHaveBeenCalledTimes(1)
  expect(youtube.listDetails).toHaveBeenCalledExactlyOnceWith(
    uploads.video.slice(0, 2).map((video) => video.id),
  )
  expect(store.put).toHaveBeenCalledWith(`channel:${ID}`, expect.any(String), {
    expiration: (later + 30 * DAY) / 1000,
  })

  expect(await extend(later + MINUTE)).toEqual({ videos: twoThousand(), more: false })
})

test('すべて取得済みのチャンネルは増やさない', async () => {
  uploads.video = series('video', 500, NOW, DAY)
  expect((await load())?.more).toBe(false)
  expect(await extend(NOW + MINUTE)).toEqual({ videos: uploads.video, more: false })
})

test('続きの取得に失敗したら、1,000本のまま以後は増やさない', async () => {
  uploads.video = series('video', 3000, NOW, DAY)
  await load()
  vi.mocked(youtube.listVideos).mockRejectedValueOnce(new Error('Too many subrequests'))
  vi.spyOn(console, 'error').mockImplementation(() => {})

  expect(await extend(NOW + MINUTE)).toEqual(NOTHING)
  expect(await load(NOW + MINUTE)).toMatchObject({
    videos: uploads.video.slice(0, 1000),
    more: false,
  })
  vi.mocked(youtube.listVideos).mockClear()
  expect(await extend(NOW + DAY)).toEqual({ videos: uploads.video.slice(0, 1000), more: false })
  expect(youtube.listVideos).not.toHaveBeenCalled()
})

test('取り直しに失敗したときも、以後は増やさない', async () => {
  uploads.video = series('video', 3000, NOW, DAY)
  await load()
  vi.mocked(youtube.listVideos).mockRejectedValueOnce(new YouTubeError('upstream_error', ''))
  vi.spyOn(console, 'error').mockImplementation(() => {})

  expect(await extend(NOW + DAY)).toEqual(NOTHING)
  expect((await load(NOW + DAY))?.more).toBe(false)
})

test('読むページ数が上限に達したら、取れた分で確定し、以後は増やさない', async () => {
  uploads.video = series('video', 3000, NOW, DAY)
  vi.mocked(youtube.listVideos).mockImplementation(sparsePages)

  // 種類ごとに1ページずつ読んだあと、通常動画を42ページ読んで上限の45回に達する。詳細は取得できない
  const loaded = await load()
  expect(loaded?.videos).toEqual(listed(uploads.video.slice(0, 215)))
  expect(loaded?.more).toBe(true)
  expect(youtube.listVideos).toHaveBeenCalledTimes(45)
  expect(youtube.listDetails).not.toHaveBeenCalled()

  // 詳細はクォータの余裕によらず次の呼び出しで補い、その後も増やさない
  used = 10_000
  const completed = { videos: uploads.video.slice(0, 215), more: false }
  expect(await extend(NOW + MINUTE)).toEqual(completed)
  expect(await extend(NOW + MINUTE)).toEqual(completed)
  expect(youtube.listVideos).toHaveBeenCalledTimes(45)
  expect(youtube.listDetails).toHaveBeenCalledTimes(5)
})

test('新着の取得で読むページ数の上限に達した種類は、間が抜けないよう新着だけにする', async () => {
  uploads.video = series('video', 10, NOW, DAY)
  uploads.short = series('short', 10, NOW - 1, DAY)
  await load()
  const later = NOW + 8 * DAY
  uploads.video = [...series('video', 3000, later, MINUTE), ...uploads.video]
  vi.mocked(youtube.listVideos).mockClear().mockImplementation(sparsePages)

  // 通常動画は上限の45回までに新着を215本しか読めず、保存済みの動画とつながらない。新着の詳細は次の呼び出しで補う
  const loaded = await load(later)
  expect(loaded?.videos).toEqual([...listed(uploads.video.slice(0, 215)), ...uploads.short])
  expect(loaded?.more).toBe(true)
  expect(youtube.listVideos).toHaveBeenCalledTimes(45)
})

test('1種類だけのチャンネルでも1,000本まで取得する', async () => {
  uploads.video = series('video', 3000, NOW, DAY)
  expect((await load())?.videos).toEqual(uploads.video.slice(0, 1000))
})

test('動画がないチャンネルは空のリストになる', async () => {
  expect((await load())?.videos).toEqual([])
})

test('詳細は遊ぶ動画の分だけ、50本ずつ取得する', async () => {
  bigChannel()
  await load()
  expect(youtube.listDetails).toHaveBeenCalledTimes(20)
  expect(saved().videos.length).toBeGreaterThan(1000)
  expect(saved().videos.filter((video) => video.details)).toHaveLength(1000)
})

test('詳細を取得できなかった動画は null にし、取り直さない', async () => {
  uploads.video = series('video', 3, NOW, DAY)
  vi.mocked(youtube.listDetails).mockResolvedValueOnce(new Map([[uploads.video[0].id, DETAILS]]))

  const loaded = await load()
  expect(loaded?.videos.map((video) => video.details)).toEqual([DETAILS, null, null])
  expect(loaded?.more).toBe(false)
})

test('詳細の取得に失敗しても動画を返し、次の呼び出しで補う', async () => {
  uploads.video = series('video', 10, NOW, DAY)
  vi.mocked(youtube.listDetails).mockRejectedValueOnce(new YouTubeError('upstream_error', ''))
  vi.spyOn(console, 'error').mockImplementation(() => {})

  const loaded = await load()
  expect(loaded?.videos).toEqual(listed(uploads.video))
  expect(loaded?.more).toBe(true)
  expect(await extend(NOW + MINUTE)).toEqual({ videos: uploads.video, more: false })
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
  vi.mocked(youtube.listDetails).mockClear()

  const later = NOW + 8 * DAY
  uploads.video = [...series('video', 2, later, DAY), ...uploads.video]
  expect((await load(later))?.videos).toEqual(uploads.video)
  expect(youtube.listVideos).toHaveBeenCalledTimes(3)
  // 詳細は新着の分だけ取得し、読み直した動画は保存済みの詳細を使う
  expect(youtube.listDetails).toHaveBeenCalledExactlyOnceWith(
    uploads.video.slice(0, 2).map((video) => video.id),
  )
  expect(store.put).toHaveBeenLastCalledWith(`channel:${ID}`, expect.any(String), {
    expiration: (NOW + 30 * DAY) / 1000,
  })
})

test('新着を取得したら、保存する動画を遊ぶ分だけにする', async () => {
  bigChannel()
  await load()
  expect(saved().videos.length).toBeGreaterThan(1000)

  await load(NOW + 8 * DAY)
  expect(saved().videos).toHaveLength(1000)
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

test('利用者の上限に達したら、取得済みのチャンネルは保存データを返し、増やす余地も残す', async () => {
  bigChannel()
  await load()
  const before = data.get(`channel:${ID}`)
  const { listVideos } = youtube
  youtube.listVideos = vi.fn(() => Promise.reject(new LimitError('client_limit', '')))
  vi.spyOn(console, 'error').mockImplementation(() => {})

  expect(await extend(NOW + MINUTE)).toEqual(NOTHING)
  expect((await load(NOW + 8 * DAY))!.videos).toHaveLength(1000)
  expect(data.get(`channel:${ID}`)).toBe(before)

  youtube.listVideos = listVideos
  expect((await extend(NOW + MINUTE)).videos).toHaveLength(2000)
})

test('詳細を1本も補えなければ保存しない', async () => {
  uploads.video = series('video', 10, NOW, DAY)
  youtube.listDetails = vi.fn(() => Promise.reject(new LimitError('client_limit', '')))
  vi.spyOn(console, 'error').mockImplementation(() => {})
  await load()
  vi.mocked(store.put).mockClear()

  const { videos, more } = await extend(NOW + MINUTE)
  expect(videos).toHaveLength(10)
  expect(more).toBe(false)
  expect(store.put).not.toHaveBeenCalled()
})
