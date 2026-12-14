/** 出題動画のうち、見えている情報 */
export type Reveal = {
  /** 0: なし、1: サムネイル、2: 埋め込みプレーヤー */
  media: 0 | 1 | 2
  /** 見えているタイトルの文字数 */
  title: number
}

const INITIAL_TITLE = 5
/** 映像を1段階開くごとの減点 */
export const MEDIA_LOSS = 200
const TITLE_LOSS_PER_CHAR = 20
const MAX_TITLE_LOSS = 600

const segmenter = new Intl.Segmenter('ja', { granularity: 'grapheme' })

/** 絵文字なども1文字として数える */
export const splitTitle = (title: string) => Array.from(segmenter.segment(title), (s) => s.segment)

export const initialReveal = (titleLength: number): Reveal => ({
  media: 0,
  title: Math.min(INITIAL_TITLE, titleLength),
})

/** タイトルを開く単位 */
export const TITLE_STEPS = [1, 10] as const

export const nextTitle = (shown: number, titleLength: number, step: number) =>
  Math.min(titleLength, shown + step)

/** 映像を開いたことによる減点。1段階ごとに一定 */
export const mediaLoss = (reveal: Reveal) => reveal.media * MEDIA_LOSS

export type RevealLosses = { mediaLoss: number; titleLoss: number }

/** 映像とタイトルを開いたことによる減点 */
export const revealLosses = (reveal: Reveal, titleLength: number): RevealLosses => ({
  mediaLoss: mediaLoss(reveal),
  titleLoss: titleLoss(reveal.title, titleLength),
})

/** タイトルを開いたことによる減点。最初に見えている文字のあと、1文字ごとに一定 */
export function titleLoss(shown: number, titleLength: number): number {
  const opened = Math.max(0, shown - initialReveal(titleLength).title)
  return Math.min(MAX_TITLE_LOSS, opened * TITLE_LOSS_PER_CHAR)
}
