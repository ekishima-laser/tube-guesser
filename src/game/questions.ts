import type { Video, VideoType } from '../../shared/types.ts'
import { hasDate } from './datedTitle.ts'
import type { Bias, Settings, WordFilter } from './settings.ts'

/** ②リストに並べる動画 */
export const listVideos = (videos: Video[], settings: Settings) =>
  videos.filter((v) => settings.types.includes(v.type))

/** 全角・半角と大文字・小文字を区別しないようにそろえる */
const normalize = (text: string) => text.normalize('NFKC').toLowerCase()

/** 言葉の区切り */
const WORD_SEPARATOR = /[、,，]/

/** 絞り込みに使う言葉。入力のままの表記で返す。オフなら空 */
export const wordsOf = (filter: WordFilter): string[] =>
  filter.on
    ? filter.word
        .split(WORD_SEPARATOR)
        .map((w) => w.trim())
        .filter(Boolean)
    : []

/** title がいずれかの言葉を含むか */
const includesAny = (title: string, words: string[]) =>
  words.some((w) => title.includes(normalize(w)))

/** 地域制限・年齢制限・子ども向けの動画と、詳細を取得できなかった動画。詳細が未取得の動画は含めない */
function isRestricted({ details }: Video): boolean {
  if (details === undefined) return false
  return !details || !!details.regionRestriction || details.ageRestricted || details.madeForKids
}

const DAY = 24 * 60 * 60 * 1000
/** 突出度を比べる相手の数（前後半分ずつ） */
const PEERS = 20
/** 比べる相手がこれより少ない動画は判定しない */
const MIN_PEERS = 5
/** 再生回数が伸びている途中なので判定しない期間 */
const SETTLING = 7 * DAY
/** 再生回数の多い動画として出題する割合 */
const POPULAR_RATIO = 0.2

function median(values: number[]): number {
  const sorted = values.toSorted((a, b) => a - b)
  const mid = sorted.length >> 1
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
}

/**
 * 突出度。同じ種類の投稿順で前後の動画（端では片側から補う）の再生回数の中央値に対する倍率。
 * 詳細がない動画・投稿から7日未満の動画は判定せず、比べる相手にも含めない。videos は新しい順
 */
export function popularity(videos: Video[], now: number): Map<Video, number> {
  const byType = new Map<VideoType, Video[]>()
  for (const video of videos) {
    if (!video.details || now - Date.parse(video.publishedAt) < SETTLING) continue
    const list = byType.get(video.type)
    if (list) list.push(video)
    else byType.set(video.type, [video])
  }
  const ratios = new Map<Video, number>()
  for (const list of byType.values()) {
    list.forEach((video, i) => {
      const start = Math.max(0, Math.min(i - PEERS / 2, list.length - PEERS - 1))
      const peers = list.slice(start, start + PEERS + 1).filter((p) => p !== video)
      if (peers.length < MIN_PEERS) return
      // 再生回数が0の動画でも割れるよう、1を足して比べる
      const base = median(peers.map((p) => p.details!.viewCount))
      ratios.set(video, (video.details!.viewCount + 1) / (base + 1))
    })
  }
  return ratios
}

/**
 * candidates のうち突出度の上位20%。出題数に足りなければ、足りるまで突出度の高い順に加える。
 * 最初の動画を必ず出題する設定では、最も古い動画も加える。突出度は絞り込む前の videos で比べる
 */
function popularOnly(
  videos: Video[],
  candidates: Video[],
  settings: Settings,
  now: number,
): Video[] {
  const ratios = popularity(videos, now)
  const judged = candidates.filter((v) => ratios.has(v))
  const size = Math.ceil(judged.length * POPULAR_RATIO)
  const wanted = settings.trial ? 1 : settings.count === 'all' ? size : settings.count
  const picked = new Set(
    judged.toSorted((a, b) => ratios.get(b)! - ratios.get(a)!).slice(0, Math.max(size, wanted)),
  )
  if (settings.includeFirst && judged.length) picked.add(judged.at(-1)!)
  return judged.filter((v) => picked.has(v))
}

/** 偏り以外の設定で絞り込んだ動画。videos は新しい順 */
function listEligible(videos: Video[], settings: Settings, now: number): Video[] {
  const excluded = wordsOf(settings.excludeWord)
  const included = wordsOf(settings.includeWord)
  const filtered = listVideos(videos, settings).filter((v) => {
    if (isRestricted(v)) return false
    if (settings.excludeDated && hasDate(v.title)) return false
    const title = normalize(v.title)
    if (excluded.length && includesAny(title, excluded)) return false
    if (included.length && !includesAny(title, included)) return false
    return true
  })
  return settings.popular ? popularOnly(videos, filtered, settings, now) : filtered
}

/**
 * 偏りがあるとき、eligible のうち新しい側（古い側）の半分。出題数に足りなければ、足りるまで続きの動画を加える。
 * 最初の動画を必ず出題する設定では、最も古い動画も加える
 */
function biasedSide(eligible: Video[], settings: Settings): Video[] {
  if (settings.bias === 'even') return eligible
  const half = Math.ceil(eligible.length / 2)
  const size = Math.max(half, questionCount(settings, half))
  if (settings.bias === 'old') return eligible.slice(-size)
  const side = eligible.slice(0, size)
  return settings.includeFirst && size < eligible.length ? [...side, eligible.at(-1)!] : side
}

/** 出題の候補にする動画。videos は新しい順 */
export const listCandidates = (videos: Video[], settings: Settings, now = Date.now()): Video[] =>
  biasedSide(listEligible(videos, settings, now), settings)

/** 出題する本数。候補が足りないときも、設定どおりの本数を返す */
export function questionCount(settings: Settings, candidates: number): number {
  if (settings.trial) return 1
  return settings.count === 'all' ? Math.max(1, candidates) : settings.count
}

/** 新しい順で index 番目の動画の出やすさ。偏りがあるときは順位に比例させる */
function weightOf(index: number, count: number, bias: Bias): number {
  if (bias === 'recent') return count - index
  if (bias === 'old') return index + 1
  return 1
}

/** videos は新しい順。候補が足りないときは null */
export function pickQuestions(
  videos: Video[],
  settings: Settings,
  random: () => number = Math.random,
  now = Date.now(),
): Video[] | null {
  const eligible = listEligible(videos, settings, now)
  const candidates = biasedSide(eligible, settings)
  const count = questionCount(settings, candidates.length)
  if (candidates.length < count) return null

  // 重みは、半分に絞る前の順位で決める
  const inSide = new Set(candidates)
  const pool = eligible
    .map((video, i) => ({ video, weight: weightOf(i, eligible.length, settings.bias) }))
    .filter((p) => inSide.has(p.video))
  const picked: Video[] = []
  if (settings.includeFirst) picked.push(pool.pop()!.video)

  while (picked.length < count) {
    let rest = random() * pool.reduce((sum, p) => sum + p.weight, 0)
    const index = pool.findIndex((p) => (rest -= p.weight) < 0)
    picked.push(...pool.splice(index, 1).map((p) => p.video))
  }
  if (settings.order === 'random') return shuffle(picked, random)
  // 投稿日時が同じ動画も②リストと同じ並びになるよう、候補の並びを使う
  const chosen = new Set(picked)
  const newest = candidates.filter((v) => chosen.has(v))
  return settings.order === 'newest' ? newest : newest.reverse()
}

function shuffle<T>(items: T[], random: () => number): T[] {
  const result = [...items]
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}
