/** 出題動画のうち、見えている情報 */
export type Reveal = {
  /** 0: なし、1: サムネイル、2: 埋め込みプレーヤー */
  media: 0 | 1 | 2
  /** 見えているタイトルの文字数 */
  title: number
}

const INITIAL_TITLE = 5
const MEDIA_PENALTY = 0.1
const TITLE_PENALTY = 0.3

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

/** 映像とタイトルを開いたことによる、それぞれの減点の割合 */
export function revealPenalties(reveal: Reveal, titleLength: number) {
  const initial = Math.min(INITIAL_TITLE, titleLength)
  const title = titleLength > initial ? (reveal.title - initial) / (titleLength - initial) : 0
  return { media: reveal.media * MEDIA_PENALTY, title: title * TITLE_PENALTY }
}

/** 情報を開いたことによる減点の割合（0〜0.5） */
export function revealPenalty(reveal: Reveal, titleLength: number): number {
  const { media, title } = revealPenalties(reveal, titleLength)
  return media + title
}
