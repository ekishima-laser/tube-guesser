/** 出題動画のうち、見えている情報 */
export type Reveal = {
  /** 0: なし、1: サムネイル、2: 埋め込みプレーヤー */
  media: 0 | 1 | 2
  /** タイトルの各文字が見えているか */
  title: boolean[]
  /** はじめから見えていた文字数。減点に含めない */
  free: number
}

const INITIAL_TITLE = 5
/** 映像を1段階開くごとの減点 */
export const MEDIA_LOSS = 200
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

/** 映像を開いたことによる減点。1段階ごとに一定 */
export const mediaLoss = (reveal: Reveal) => reveal.media * MEDIA_LOSS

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
