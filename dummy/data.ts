import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import type { ChannelVideos, Video, VideoType } from '../shared/types.ts'

const TYPES: Record<string, VideoType> = { 動画: 'video', ショート: 'short', ライブ: 'live' }

const COLUMNS = ['投稿日', '種類', 'タイトル', '再生回数', '長さ', 'サムネイル']

/** 空欄のときに入れる値の範囲。長さは秒 */
const RANGES: Record<VideoType, { views: [number, number]; duration: [number, number] }> = {
  video: { views: [8_000, 60_000], duration: [5 * 60, 20 * 60] },
  short: { views: [10_000, 120_000], duration: [12, 58] },
  live: { views: [3_000, 25_000], duration: [50 * 60, 180 * 60] },
}

export type DummyData = ChannelVideos & {
  /** サムネイルに画像を指定した動画の、IDとファイル名 */
  images: Map<string, string>
}

/** 引用符で囲んだ値にも対応したCSVの読み込み。空行は空の値1つの行になる */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [[]]
  // 値と、それに続く区切り（カンマ・改行・終わり）
  for (const [, quoted, plain, end] of text.matchAll(/(?:"((?:[^"]|"")*)"|([^,\r\n]*))(,|\r?\n|$)/g)) {
    rows.at(-1)!.push((quoted?.replaceAll('""', '"') ?? plain).trim())
    if (end === '') break
    if (end !== ',') rows.push([])
  }
  return rows
}

/** 「1:02:03」「12:34」を秒にする */
function parseDuration(text: string): number {
  if (!/^\d+(:\d{1,2}){1,2}$/.test(text)) throw new Error(`長さ「${text}」を読めません（例 12:34）`)
  return text.split(':').reduce((sum, n) => sum * 60 + Number(n), 0)
}

function parseViews(text: string): number {
  const digits = text.replaceAll(',', '')
  if (!/^\d+$/.test(digits)) throw new Error(`再生回数「${text}」を読めません（例 123456）`)
  return Number(digits)
}

/** 「2026-12-20」「2026/12/20」を、seed で決めた 10〜21時台（日本時間）の日時にする */
function parseDate(text: string, seed: number): string {
  const [, year, month, day] = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/.exec(text) ?? []
  const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day), 1))
  if (!year || date.getUTCMonth() !== Number(month) - 1) {
    throw new Error(`投稿日「${text}」を読めません（例 2026-12-20）`)
  }
  date.setUTCMinutes(Math.floor(seed * 12 * 60))
  return date.toISOString().replace('.000Z', 'Z')
}

const between = ([min, max]: [number, number], ratio: number) =>
  Math.round(min * (max / min) ** ratio)

function toVideo(cell: (column: string) => string): Video {
  const type = TYPES[cell('種類')]
  if (!type) throw new Error(`種類「${cell('種類')}」は使えません（動画・ショート・ライブ）`)
  const title = cell('タイトル')
  if (!title) throw new Error('タイトルがありません')

  // 空欄に入れる値が毎回同じになるよう、行の内容から決める
  const hash = createHash('sha256').update([cell('投稿日'), type, title].join('\n')).digest()
  const ratio = (index: number) => hash.readUInt32BE(index * 4) / 2 ** 32
  const range = RANGES[type]
  return {
    id: hash.toString('base64url').slice(-11),
    title,
    publishedAt: parseDate(cell('投稿日'), ratio(0)),
    type,
    details: {
      viewCount: cell('再生回数') ? parseViews(cell('再生回数')) : between(range.views, ratio(1)),
      duration: cell('長さ') ? parseDuration(cell('長さ')) : between(range.duration, ratio(2)),
      ageRestricted: false,
      madeForKids: false,
    },
  }
}

/** videos.csv の中身を、新しい順の動画と画像の指定にする。hasImage は画像のファイルがあるかを返す */
export function parseVideos(
  csv: string,
  hasImage: (name: string) => boolean,
): Pick<DummyData, 'videos' | 'images'> {
  const [header, ...rows] = parseCsv(csv)
  const missing = COLUMNS.filter((column) => !header.includes(column))
  if (missing.length) throw new Error(`videos.csv に列「${missing.join('・')}」がありません`)

  const videos = new Map<string, Video>()
  const images = new Map<string, string>()
  rows.forEach((row, i) => {
    if (row.every((value) => !value)) return
    const cell = (column: string) => row[header.indexOf(column)] ?? ''
    try {
      const video = toVideo(cell)
      if (videos.has(video.id)) throw new Error('同じ動画がすでにあります')
      const image = cell('サムネイル')
      if (image && !hasImage(image)) throw new Error(`images/${image} がありません`)
      videos.set(video.id, video)
      if (image) images.set(video.id, image)
    } catch (error) {
      throw new Error(`videos.csv の${i + 2}行目: ${(error as Error).message}`, { cause: error })
    }
  })
  return {
    videos: [...videos.values()].sort((a, b) => (a.publishedAt < b.publishedAt ? 1 : -1)),
    images,
  }
}

/** ExcelでShift_JISのCSVとして保存されても読めるようにする */
function decode(bytes: Uint8Array): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    return new TextDecoder('shift_jis').decode(bytes)
  }
}

export const imagePath = (name: string) => `/dummy/images/${encodeURIComponent(name)}`

export function loadDummy(): DummyData {
  const file = (name: string) => new URL(name, import.meta.url)
  const hasImage = (name: string) => existsSync(file(`images/${encodeURIComponent(name)}`))
  const { title, handle, icon } = JSON.parse(readFileSync(file('channel.json'), 'utf8')) as {
    title: string
    handle: string
    icon: string
  }
  if (!hasImage(icon)) throw new Error(`channel.json: images/${icon} がありません`)
  return {
    channel: { id: 'UCdummydummydummydummydu', handle, title, icon: imagePath(icon) },
    ...parseVideos(decode(readFileSync(file('videos.csv'))), hasImage),
    more: false,
  }
}
