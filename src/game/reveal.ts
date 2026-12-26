import { PLICY } from '../platform.ts'

/** 出題動画のうち、見えている情報 */
export type Reveal = {
  /** 0: なし、1: モザイクをかけたサムネイル、2: サムネイル、3: 埋め込みプレーヤー */
  media: Media
  /** タイトルの各文字が見えているか */
  title: boolean[]
  /** はじめから見えていた文字数。減点に含めない */
  free: number
}

export type Media = 0 | 1 | 2 | 3

/** サムネイルを完全に見せる段階 */
export const THUMBNAIL = 2
/** 埋め込みプレーヤーを見せる段階 */
export const PLAYER = 3

const INITIAL_TITLE = 5
/** サムネイルを1段階開くごとの減点 */
const THUMBNAIL_STEP_LOSS = 100
/** 埋め込みプレーヤーを開く減点 */
const PLAYER_LOSS = 200

/** 開ける最後の段階。PLiCyではiframeで外部の内容を表示できないため、サムネイルまでにする */
export const LAST_MEDIA: Media = PLICY ? THUMBNAIL : PLAYER

/** media の段階から次の段階へ開くときの減点 */
export const nextMediaLoss = (media: Media) => (media < THUMBNAIL ? THUMBNAIL_STEP_LOSS : PLAYER_LOSS)

const TITLE_LOSS_PER_CHAR = 20
const MAX_TITLE_LOSS = 600

const segmenter = new Intl.Segmenter('ja', { granularity: 'grapheme' })

/** 絵文字なども1文字として数える */
export const splitTitle = (title: string) => Array.from(segmenter.segment(title), (s) => s.segment)

const BRACKETS = new Set(['【', '】'])

/** 最初の5文字と、showBrackets なら「【」「】」をはじめから見せる */
export function initialReveal(chars: string[], showBrackets: boolean): Reveal {
  const title = chars.map((c, i) => i < INITIAL_TITLE || (showBrackets && BRACKETS.has(c)))
  return { media: 0, title, free: shownCount(title) }
}

/** タイトルを開く単位 */
export const TITLE_STEPS = [1, 10] as const

export const shownCount = (title: boolean[]) => title.filter(Boolean).length

/** まだ見えていない文字を、前から step 文字開く */
export function revealNext(title: boolean[], step: number): boolean[] {
  let rest = step
  return title.map((shown) => {
    if (shown || rest === 0) return shown
    rest--
    return true
  })
}

/** index 番目の文字を開く */
export const revealAt = (title: boolean[], index: number) =>
  title.map((shown, i) => shown || i === index)

/** 映像を開いたことによる減点 */
export const mediaLoss = ({ media }: Reveal) =>
  Math.min(media, THUMBNAIL) * THUMBNAIL_STEP_LOSS + (media === PLAYER ? PLAYER_LOSS : 0)

export type RevealLosses = { mediaLoss: number; titleLoss: number }

/** 映像とタイトルを開いたことによる減点 */
export const revealLosses = (reveal: Reveal): RevealLosses => ({
  mediaLoss: mediaLoss(reveal),
  titleLoss: titleLoss(openedCount(reveal)),
})

/** はじめから見えていた文字のほかに開いた文字数 */
export const openedCount = (reveal: Reveal) => shownCount(reveal.title) - reveal.free

/** タイトルを開いたことによる減点。開いた1文字ごとに一定 */
export const titleLoss = (opened: number) =>
  Math.min(MAX_TITLE_LOSS, Math.max(0, opened) * TITLE_LOSS_PER_CHAR)
