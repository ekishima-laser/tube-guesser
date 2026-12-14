import type { Video } from '../../shared/types.ts'
import type { Reveal } from './reveal.ts'
import type { ScoreBreakdown } from './score.ts'
import { listVideos, pickQuestions } from './questions.ts'
import type { Settings } from './settings.ts'

export type Game = {
  /** ②リスト。新しい順 */
  list: Video[]
  questions: Video[]
}

export type Answer = {
  seconds: number
  /** 出題動画と答えた動画の投稿日時の差（ミリ秒） */
  gap: number
  breakdown: ScoreBreakdown
  /** 答えたときに見えていた情報 */
  reveal: Reveal
  /** タイトルの文字数 */
  titleLength: number
}

export function createGame(videos: Video[], settings: Settings): Game | null {
  const questions = pickQuestions(videos, settings)
  if (!questions) return null
  return { list: listVideos(videos, settings), questions }
}
