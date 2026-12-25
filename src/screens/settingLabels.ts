import type { VideoType } from '../../shared/types.ts'
import type { Bias, Order, QuestionCount } from '../game/settings.ts'

/** 設定画面と結果画面で使う、設定の選択肢の表示名 */
export const TYPES: [VideoType, string][] = [
  ['video', '通常動画'],
  ['short', 'Shorts'],
  ['live', 'ライブ配信'],
]
export const COUNTS: [QuestionCount, string][] = [
  [5, '5問'],
  [10, '10問'],
  [20, '20問'],
  ['all', 'すべての動画'],
]
export const BIASES: [Bias, string][] = [
  ['even', '均等'],
  ['recent', '最近の動画が多め'],
  ['old', '古い動画が多め'],
]
export const ORDERS: [Order, string][] = [
  ['random', 'ランダム'],
  ['oldest', '古い動画から順に'],
  ['newest', '新しい動画から順に'],
]
export const SHOW_BRACKETS = '動画タイトルの「 【 」と「 】 」をはじめから表示する'
export const EXCLUDE_DATED = 'タイトルに日付がある動画を出題しない'
export const INCLUDE_FIRST = '最初の動画を必ず出題する'
export const POPULAR = '再生回数の多い動画を出題する'
