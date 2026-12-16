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
}

export const DEFAULT_SETTINGS: Settings = {
  count: 5,
  types: ['video', 'short', 'live'],
  bias: 'even',
  includeFirst: false,
  excludeDated: false,
  showBrackets: false,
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
