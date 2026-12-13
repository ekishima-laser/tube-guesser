import type { Video } from '../../shared/types.ts'
import type { Reveal } from './reveal.ts'
import { listVideos, pickQuestions } from './questions.ts'
import { baseScore, maxScores } from './score.ts'
import type { Settings } from './settings.ts'

export type Game = {
  /** ②リスト。新しい順 */
  list: Video[]
  questions: Video[]
  maxScores: number[]
  /** 満点のうち基礎点数。残りは投稿時期ボーナス */
  baseScore: number
}

export type Answer = {
  seconds: number
  score: number
  /** 答えた動画の、出題動画からのリスト上の距離。0ならずれなし */
  distance: number
  /** 出題動画からの離れ具合（0〜1） */
  miss: number
  /** 答えたときに見えていた情報 */
  reveal: Reveal
  /** タイトルの文字数 */
  titleLength: number
}

export function createGame(videos: Video[], settings: Settings): Game | null {
  const questions = pickQuestions(videos, settings)
  if (!questions) return null
  const now = Date.now()
  return {
    list: listVideos(videos, settings),
    questions,
    maxScores: maxScores(questions, now),
    baseScore: baseScore(questions, now),
  }
}
