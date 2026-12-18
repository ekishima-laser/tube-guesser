import type { Video } from '../../shared/types.ts'
import { hasDate } from './datedTitle.ts'
import type { Bias, Settings, WordFilter } from './settings.ts'

/** ②リストに並べる動画 */
export const listVideos = (videos: Video[], settings: Settings) =>
  videos.filter((v) => settings.types.includes(v.type))

/** 全角・半角と大文字・小文字を区別しないようにそろえる */
const normalize = (text: string) => text.normalize('NFKC').toLowerCase()

/** 絞り込みに使う言葉。オフか、言葉がなければ null */
function wordOf(filter: WordFilter): string | null {
  const word = normalize(filter.word).trim()
  return filter.on && word ? word : null
}

/** 地域制限・年齢制限・子ども向けの動画と、詳細を取得できなかった動画。詳細が未取得の動画は含めない */
function isRestricted({ details }: Video): boolean {
  if (details === undefined) return false
  return !details || !!details.regionRestriction || details.ageRestricted || details.madeForKids
}

/** 出題の候補にする動画 */
export function listCandidates(videos: Video[], settings: Settings): Video[] {
  const excluded = wordOf(settings.excludeWord)
  const included = wordOf(settings.includeWord)
  return listVideos(videos, settings).filter((v) => {
    if (isRestricted(v)) return false
    if (settings.excludeDated && hasDate(v.title)) return false
    const title = normalize(v.title)
    if (excluded && title.includes(excluded)) return false
    if (included && !title.includes(included)) return false
    return true
  })
}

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
): Video[] | null {
  const candidates = listCandidates(videos, settings)
  const count = questionCount(settings, candidates.length)
  if (candidates.length < count) return null

  const pool = candidates.map((video, i) => ({
    video,
    weight: weightOf(i, candidates.length, settings.bias),
  }))
  const picked: Video[] = []
  if (settings.includeFirst) picked.push(pool.pop()!.video)

  while (picked.length < count) {
    let rest = random() * pool.reduce((sum, p) => sum + p.weight, 0)
    const index = pool.findIndex((p) => (rest -= p.weight) < 0)
    picked.push(...pool.splice(index, 1).map((p) => p.video))
  }
  return shuffle(picked, random)
}

function shuffle<T>(items: T[], random: () => number): T[] {
  const result = [...items]
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}
