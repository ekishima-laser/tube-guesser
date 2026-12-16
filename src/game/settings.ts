import type { VideoType } from '../../shared/types.ts'

export type Bias = 'even' | 'recent' | 'old'

/** 出題数。all は出題できる動画すべて */
export type QuestionCount = 5 | 10 | 20 | 'all'

export type Settings = {
  count: QuestionCount
  types: VideoType[]
  bias: Bias
  includeFirst: boolean
  excludeDated: boolean
  showBrackets: boolean
  /** 指定した言葉を含む動画を出題しない */
  excludeWord: WordFilter
  /** 指定した言葉を含む動画だけを出題する */
  includeWord: WordFilter
  /** ゲーム画面にコメントを表示するスペースを空ける */
  commentSpace: boolean
  /** ゲーム画面に配信者を表示するスペースを空ける */
  faceSpace: boolean
}

/** 言葉による絞り込み。word は入力したまま保存する */
export type WordFilter = { on: boolean; word: string }

const OFF: WordFilter = { on: false, word: '' }

const wordFilterOf = (saved: unknown): WordFilter => {
  const f = saved as Partial<WordFilter> | undefined
  return typeof f?.on === 'boolean' && typeof f.word === 'string'
    ? { on: f.on, word: f.word }
    : OFF
}

export const DEFAULT_SETTINGS: Settings = {
  count: 5,
  types: ['video', 'short', 'live'],
  bias: 'even',
  includeFirst: false,
  excludeDated: false,
  showBrackets: false,
  excludeWord: OFF,
  includeWord: OFF,
  commentSpace: false,
  faceSpace: false,
}

const KEY = 'settings'
const COUNTS: QuestionCount[] = [5, 10, 20, 'all']
const BIASES: Bias[] = ['even', 'recent', 'old']
const TYPES: VideoType[] = ['video', 'short', 'live']

/** 保存した設定。項目ごとに確かめ、読めない項目は初期値にする */
export function loadSettings(): Settings {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Settings>
    const d = DEFAULT_SETTINGS
    return {
      count: COUNTS.includes(saved.count!) ? saved.count! : d.count,
      types: Array.isArray(saved.types)
        ? TYPES.filter((t) => saved.types!.includes(t))
        : d.types,
      bias: BIASES.includes(saved.bias!) ? saved.bias! : d.bias,
      includeFirst: typeof saved.includeFirst === 'boolean' ? saved.includeFirst : d.includeFirst,
      excludeDated: typeof saved.excludeDated === 'boolean' ? saved.excludeDated : d.excludeDated,
      showBrackets: typeof saved.showBrackets === 'boolean' ? saved.showBrackets : d.showBrackets,
      excludeWord: wordFilterOf(saved.excludeWord),
      includeWord: wordFilterOf(saved.includeWord),
      commentSpace: typeof saved.commentSpace === 'boolean' ? saved.commentSpace : d.commentSpace,
      faceSpace: typeof saved.faceSpace === 'boolean' ? saved.faceSpace : d.faceSpace,
    }
  } catch {
    return DEFAULT_SETTINGS
  }
}

export function saveSettings(settings: Settings) {
  try {
    localStorage.setItem(KEY, JSON.stringify(settings))
  } catch {
    // 保存できない環境では毎回初期値から始める
  }
}
