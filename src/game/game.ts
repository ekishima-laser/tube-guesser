import type { Video } from '../../shared/types.ts'
import { listVideos, pickQuestions } from './questions.ts'
import { maxScores } from './score.ts'
import type { Settings } from './settings.ts'

export type Game = {
  /** ②リスト。新しい順 */
  list: Video[]
  questions: Video[]
  maxScores: number[]
}

export type Answer = {
  seconds: number
  score: number
  /** 答えた動画の、正解からのリスト上の距離。0なら正解 */
  distance: number
  /** 正解からの離れ具合（0〜1） */
  miss: number
  /** 情報を開いたことによる減点の割合 */
  penalty: number
}

export function createGame(videos: Video[], settings: Settings): Game | null {
  const questions = pickQuestions(videos, settings)
  if (!questions) return null
  return {
    list: listVideos(videos, settings),
    questions,
    maxScores: maxScores(questions, Date.now()),
  }
}
