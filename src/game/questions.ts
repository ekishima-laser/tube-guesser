import type { Video } from '../../shared/types.ts'
import { hasDate } from './datedTitle.ts'
import type { Bias, Settings } from './settings.ts'

export const QUESTION_COUNT = 5

/** ②リストに並べる動画 */
export const listVideos = (videos: Video[], settings: Settings) =>
  videos.filter((v) => settings.types.includes(v.type))

/** 出題の候補にする動画 */
export const listCandidates = (videos: Video[], settings: Settings) =>
  listVideos(videos, settings).filter((v) => !settings.excludeDated || !hasDate(v.title))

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
  if (candidates.length < QUESTION_COUNT) return null

  const pool = candidates.map((video, i) => ({
    video,
    weight: weightOf(i, candidates.length, settings.bias),
  }))
  const picked: Video[] = []
  if (settings.includeFirst) picked.push(pool.pop()!.video)

  while (picked.length < QUESTION_COUNT) {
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
