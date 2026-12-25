import type { Video } from '../../shared/types.ts'
import { revealLosses, type Reveal } from './reveal.ts'
import {
  gapOf,
  missLoss,
  missRatio,
  scoreBreakdown,
  timeLoss,
  type ScoreBreakdown,
} from './score.ts'
import { listVideos, pickQuestions } from './questions.ts'
import type { Settings } from './settings.ts'

export type Game = {
  /** ②リスト。新しい順 */
  list: Video[]
  questions: Video[]
  /** タイトルの「【」「】」をはじめから見せる */
  showBrackets: boolean
  /** 投稿順に出題する */
  ordered: boolean
  /** ゲーム画面にコメントを表示するスペースを空ける */
  commentSpace: boolean
  /** ゲーム画面に配信者を表示するスペースを空ける */
  faceSpace: boolean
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
  return {
    list: listVideos(videos, settings),
    questions,
    showBrackets: settings.showBrackets,
    ordered: settings.order !== 'random',
    commentSpace: settings.commentSpace,
    faceSpace: settings.faceSpace,
  }
}

type AnswerInput = {
  question: Video
  picked: Video
  seconds: number
  reveal: Reveal
  titleLength: number
  listLength: number
  now: number
}

/** 答えた動画・かかった秒数・見えていた情報から、回答の記録と得点を作る */
export function answerOf(input: AnswerInput): Answer {
  const { question, picked, seconds, reveal, titleLength, listLength, now } = input
  return {
    seconds,
    gap: gapOf(question, picked),
    breakdown: scoreBreakdown({
      timeLoss: timeLoss(seconds, listLength),
      missLoss: missLoss(missRatio(question, picked, now)),
      ...revealLosses(reveal),
    }),
    reveal,
    titleLength,
  }
}
