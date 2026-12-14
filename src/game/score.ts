import type { Video } from '../../shared/types.ts'

/** 1問の満点 */
export const MAX_SCORE = 2_000

export const totalScore = (questionCount: number) => MAX_SCORE * questionCount

const TIME_LOSS_PER_SECOND = 10
const MAX_TIME_LOSS = 600
export const DAY_MS = 86_400_000
/** ずれ率の分母にする経過日数の下限 */
const MIN_AGE_DAYS = 30

/** 減点が始まるまでの秒数 */
export const graceSeconds = (listLength: number) => 3 * Math.sqrt(listLength)

/** 基準秒数を過ぎたら、1秒ごとに減点する */
export const timeLoss = (seconds: number, listLength: number) =>
  Math.min(
    MAX_TIME_LOSS,
    Math.floor(Math.max(0, seconds - graceSeconds(listLength))) * TIME_LOSS_PER_SECOND,
  )

/** 出題動画と答えた動画の投稿日時の差（ミリ秒） */
export const gapOf = (question: Video, picked: Video) =>
  Math.abs(Date.parse(question.publishedAt) - Date.parse(picked.publishedAt))

/**
 * ずれ率（0〜1）= 投稿日時の差 ÷ 出題動画の経過日数。
 * 古い動画ほど、同じ差でも減点が小さい。
 */
export function missRatio(question: Video, picked: Video, now: number): number {
  const age = Math.max(now - Date.parse(question.publishedAt), MIN_AGE_DAYS * DAY_MS)
  return Math.min(1, gapOf(question, picked) / age)
}

export const missLoss = (miss: number) => Math.round(MAX_SCORE * miss)

/** 満点からの各減点と得点。得点は0点を下回らない */
export type ScoreBreakdown = {
  timeLoss: number
  missLoss: number
  mediaLoss: number
  titleLoss: number
  score: number
}

export function scoreBreakdown(losses: Omit<ScoreBreakdown, 'score'>): ScoreBreakdown {
  const total = losses.timeLoss + losses.missLoss + losses.mediaLoss + losses.titleLoss
  return { ...losses, score: Math.max(0, MAX_SCORE - total) }
}
