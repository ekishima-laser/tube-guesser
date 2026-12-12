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

/** seconds が null の問題はギブアップ */
export type Answer = { seconds: number | null; score: number }

export function createGame(videos: Video[], settings: Settings): Game | null {
  const questions = pickQuestions(videos, settings)
  if (!questions) return null
  return {
    list: listVideos(videos, settings),
    questions,
    maxScores: maxScores(questions, Date.now()),
  }
}
