import type { VideoType } from '../../shared/types.ts'
import { storageKey } from '../platform.ts'

export type Bias = 'even' | 'recent' | 'old'

/** 出題する順番。oldest は投稿の古い順、newest は新しい順 */
export type Order = 'random' | 'oldest' | 'newest'

/** 出題数。all は出題できる動画すべて */
export type QuestionCount = 5 | 10 | 20 | 'all'

export type Settings = {
  count: QuestionCount
  types: VideoType[]
  bias: Bias
  order: Order
  includeFirst: boolean
  excludeDated: boolean
  showBrackets: boolean
  /** 同じ時期の動画より再生回数が突出した動画を出題する */
  popular: boolean
  /** 指定した言葉を含む動画を出題しない */
  excludeWord: WordFilter
  /** 指定した言葉を含む動画だけを出題する */
  includeWord: WordFilter
  /** ゲーム画面にコメントを表示するスペースを空ける */
  commentSpace: boolean
  /** ゲーム画面に配信者を表示するスペースを空ける */
  faceSpace: boolean
  /** 出題数にかかわらず1問だけ出題する（お試し用） */
  trial: boolean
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
  order: 'random',
  includeFirst: false,
  excludeDated: false,
  showBrackets: false,
  popular: false,
  excludeWord: OFF,
  includeWord: OFF,
  commentSpace: false,
  faceSpace: false,
  trial: false,
}

const KEY = storageKey('settings')
const COUNTS: QuestionCount[] = [5, 10, 20, 'all']
const BIASES: Bias[] = ['even', 'recent', 'old']
const ORDERS: Order[] = ['random', 'oldest', 'newest']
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
      order: ORDERS.includes(saved.order!) ? saved.order! : d.order,
      includeFirst: typeof saved.includeFirst === 'boolean' ? saved.includeFirst : d.includeFirst,
      excludeDated: typeof saved.excludeDated === 'boolean' ? saved.excludeDated : d.excludeDated,
      showBrackets: typeof saved.showBrackets === 'boolean' ? saved.showBrackets : d.showBrackets,
      popular: typeof saved.popular === 'boolean' ? saved.popular : d.popular,
      excludeWord: wordFilterOf(saved.excludeWord),
      includeWord: wordFilterOf(saved.includeWord),
      commentSpace: typeof saved.commentSpace === 'boolean' ? saved.commentSpace : d.commentSpace,
      faceSpace: typeof saved.faceSpace === 'boolean' ? saved.faceSpace : d.faceSpace,
      trial: typeof saved.trial === 'boolean' ? saved.trial : d.trial,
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

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'

/** 共有リンクの s に入れる値。言葉以外の出題設定をビットに詰め、3文字にする */
function packSettings(settings: Settings): string {
  const types = TYPES.reduce((bits, t, i) => bits | (settings.types.includes(t) ? 1 << i : 0), 0)
  const bits =
    COUNTS.indexOf(settings.count) |
    (types << 2) |
    (BIASES.indexOf(settings.bias) << 5) |
    (Number(settings.includeFirst) << 7) |
    (Number(settings.excludeDated) << 8) |
    (Number(settings.showBrackets) << 9) |
    (Number(settings.popular) << 10) |
    (ORDERS.indexOf(settings.order) << 11)
  return B64[bits & 63] + B64[(bits >> 6) & 63] + B64[bits >> 12]
}

function unpackSettings(code: string): Partial<Settings> | null {
  // 2文字のリンクは順番の設定がない頃のもので、順番はランダムになる
  if (code.length !== 2 && code.length !== 3) return null
  const digits = [...code].map((c) => B64.indexOf(c))
  if (digits.includes(-1)) return null
  const bits = digits.reduce((sum, digit, i) => sum | (digit << (i * 6)), 0)
  const bias = BIASES[(bits >> 5) & 3]
  const order = ORDERS[(bits >> 11) & 3]
  if (!bias || !order) return null
  return {
    count: COUNTS[bits & 3],
    types: TYPES.filter((_, i) => bits & (1 << (i + 2))),
    bias,
    order,
    includeFirst: Boolean(bits & (1 << 7)),
    excludeDated: Boolean(bits & (1 << 8)),
    showBrackets: Boolean(bits & (1 << 9)),
    popular: Boolean(bits & (1 << 10)),
  }
}

/** 共有リンクに付ける出題設定。不快な言葉を広めないよう、言葉の設定は付けない */
export const settingsQuery = (settings: Settings) => `&s=${packSettings(settings)}`

/** 共有リンクの出題設定。言葉と配信者向けの設定はオフにする。出題設定がなければ null */
export function settingsFromQuery(params: URLSearchParams): Settings | null {
  const code = params.get('s')
  const packed = code === null ? null : unpackSettings(code)
  return packed && { ...DEFAULT_SETTINGS, ...packed }
}
