import type { Video } from '../../shared/types.ts'

/** 1問あたりの満点の平均。満点の合計は 出題数 × これ */
export const SCORE_PER_QUESTION = 2_000

export const totalScore = (questionCount: number) => SCORE_PER_QUESTION * questionCount

/** 各問の重み。1に、古さに応じて最大1を足す */
function weightsOf(questions: Video[], now: number): number[] {
  const ages = questions.map((v) => Math.max(0, now - Date.parse(v.publishedAt)))
  const oldest = Math.max(...ages)
  return ages.map((age) => 1 + (oldest ? age / oldest : 0))
}

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0)

/** 各問の満点。合計は必ず totalScore(出題数) になる */
export function maxScores(questions: Video[], now: number): number[] {
  const weights = weightsOf(questions, now)
  const total = sum(weights)
  const totalPoints = totalScore(questions.length)

  // 累計を丸めた差を取り、四捨五入のずれで合計が変わらないようにする
  let weightSum = 0
  let assigned = 0
  return weights.map((weight) => {
    weightSum += weight
    const score = Math.round((totalPoints * weightSum) / total) - assigned
    assigned += score
    return score
  })
}

/** 満点のうち、重みの1にあたる点数。全問で共通。満点との差が投稿時期ボーナス */
export const baseScore = (questions: Video[], now: number) =>
  Math.floor(totalScore(questions.length) / sum(weightsOf(questions, now)))

/** 減点が始まるまでの秒数 */
export const graceSeconds = (listLength: number) => 3 * Math.sqrt(listLength)

/**
 * 答えた動画が出題動画からどれだけ離れているか（0〜1）。リスト上の位置で測る。
 * 出題動画そのものは0。出題動画から見て同じ側の端（最新・最古）の動画は1。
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

/** 満点から、時間・ずれ・映像の表示・タイトルの表示のそれぞれで減った点数。合計すると満点 − 得点になる */
export type ScoreBreakdown = {
  timeLoss: number
  missLoss: number
  mediaLoss: number
  titleLoss: number
  score: number
}

export function scoreBreakdown(
  maxScore: number,
  seconds: number,
  listLength: number,
  miss = 0,
  mediaPenalty = 0,
  titlePenalty = 0,
): ScoreBreakdown {
  const grace = graceSeconds(listLength)
  const timed = (maxScore * grace) / Math.max(grace, seconds)
  const afterTime = Math.round(timed)
  const afterMiss = Math.round(timed * (1 - miss))
  const afterMedia = Math.round(timed * (1 - miss) * (1 - mediaPenalty))
  const score = scoreOf(maxScore, seconds, listLength, miss, mediaPenalty + titlePenalty)
  return {
    timeLoss: maxScore - afterTime,
    missLoss: afterTime - afterMiss,
    mediaLoss: afterMiss - afterMedia,
    titleLoss: afterMedia - score,
    score,
  }
}
