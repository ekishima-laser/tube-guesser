import type { Video } from '../../shared/types.ts'

export const TOTAL_SCORE = 10_000

/** 各問の満点。合計は必ず TOTAL_SCORE になる */
export function maxScores(questions: Video[], now: number): number[] {
  const ages = questions.map((v) => Math.max(0, now - Date.parse(v.publishedAt)))
  const oldest = Math.max(...ages)
  const weights = ages.map((age) => 1 + (oldest ? age / oldest : 0))
  const total = weights.reduce((sum, w) => sum + w, 0)

  // 累計を丸めた差を取り、四捨五入のずれで合計が変わらないようにする
  let weightSum = 0
  let assigned = 0
  return weights.map((weight) => {
    weightSum += weight
    const score = Math.round((TOTAL_SCORE * weightSum) / total) - assigned
    assigned += score
    return score
  })
}

/** 減点が始まるまでの秒数 */
export const graceSeconds = (listLength: number) => 3 * Math.sqrt(listLength)

/**
 * 答えた動画が正解からどれだけ離れているか（0〜1）。リスト上の位置で測る。
 * 正解は0。正解から見て同じ側の端（最新・最古）の動画は1。
 */
export function missRatio(answerIndex: number, pickedIndex: number, listLength: number): number {
  if (pickedIndex === answerIndex) return 0
  const span = pickedIndex < answerIndex ? answerIndex : listLength - 1 - answerIndex
  return Math.abs(pickedIndex - answerIndex) / span
}

export function scoreOf(
  maxScore: number,
  seconds: number,
  listLength: number,
  miss = 0,
  penalty = 0,
): number {
  const grace = graceSeconds(listLength)
  return Math.round(((maxScore * grace) / Math.max(grace, seconds)) * (1 - miss) * (1 - penalty))
}

/** 満点から、時間・ずれ・情報表示のそれぞれで減った点数。合計すると満点 − 得点になる */
export type ScoreBreakdown = {
  timeLoss: number
  missLoss: number
  revealLoss: number
  score: number
}

export function scoreBreakdown(
  maxScore: number,
  seconds: number,
  listLength: number,
  miss = 0,
  penalty = 0,
): ScoreBreakdown {
  const grace = graceSeconds(listLength)
  const timed = (maxScore * grace) / Math.max(grace, seconds)
  const afterTime = Math.round(timed)
  const afterMiss = Math.round(timed * (1 - miss))
  const score = scoreOf(maxScore, seconds, listLength, miss, penalty)
  return {
    timeLoss: maxScore - afterTime,
    missLoss: afterTime - afterMiss,
    revealLoss: afterMiss - score,
    score,
  }
}
