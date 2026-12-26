import type { VideoType } from '../../shared/types.ts'
import type { Bias, Order, QuestionCount } from '../game/settings.ts'

/** 設定画面と結果画面で使う、設定の選択肢の表示名 */
export const TYPES: [VideoType, string][] = [
  ['video', '動画'],
  ['short', 'ショート'],
  ['live', 'ライブ'],
]
export const COUNTS: [QuestionCount, string][] = [
  [5, '5問'],
  [10, '10問'],
  [20, '20問'],
  ['all', '全て'],
]
export const BIASES: [Bias, string][] = [
  ['even', '均等'],
  ['recent', '新しい半分'],
  ['old', '古い半分'],
]
export const ORDERS: [Order, string][] = [
  ['random', 'ランダム'],
  ['oldest', '古い順'],
  ['newest', '新しい順'],
]
export const SHOW_BRACKETS = '動画タイトルの「 【 」と「 】 」をはじめから表示する'
export const EXCLUDE_DATED = 'タイトルに日付がある動画を出題しない'
export const INCLUDE_FIRST = '最初の動画を必ず出題する'
export const POPULAR = '再生回数の多い動画を出題する'

/** 設定画面の「？」で出す説明。\n で改行できる */
export const HELP = {
  bias: '「新しい半分」は投稿が新しい側の半分から出題します。',
  popular: '同じ時期のほかの動画と比べて再生数が特に多いものを出題します。',
  excludeWord: 'タイトルに言葉を含む動画を除外します。\n「、」で区切ると複数の言葉を指定できます。',
  includeWord: 'タイトルに言葉を含む動画のみ出題します。\n「、」で区切ると複数の言葉のどれかを含む動画を出題します。',
  commentSpace: 'ゲーム画面の右上を空けます。',
  faceSpace: 'ゲーム画面の左下を空けます。',
}
