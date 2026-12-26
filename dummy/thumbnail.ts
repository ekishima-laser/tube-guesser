import type { Video } from '../shared/types.ts'

const LINE_WIDTH = 11
const MAX_LINES = 4
const FONT_SIZE = 100
const LINE_HEIGHT = 136

const segmenter = new Intl.Segmenter('ja', { granularity: 'word' })

/** 全角を1、半角を0.5と数えた幅 */
const widthOf = (text: string) =>
  [...text].reduce((sum, char) => sum + (/[ -~]/.test(char) ? 0.5 : 1), 0)

/** 行の先頭に置かない文字 */
const NO_START = /^[】」）、。！？!?ー]/

/** 単語の切れ目で折り返す */
function wrap(title: string): string[] {
  const lines = ['']
  for (const { segment } of segmenter.segment(title)) {
    const last = lines.at(-1)!
    if (last && widthOf(last + segment) > LINE_WIDTH && !NO_START.test(segment)) {
      lines.push(segment.trimStart())
    } else {
      lines[lines.length - 1] += segment
    }
  }
  return lines.slice(0, MAX_LINES)
}

const escape = (text: string) =>
  text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')

/** タイトルを入れた単色の画像（SVG）。色は動画のIDで決まる */
export function dummyThumbnail({ id, title }: Video): string {
  const hue = [...id].reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) % 360, 0)
  const lines = wrap(title)
  const top = 360 - ((lines.length - 1) * LINE_HEIGHT) / 2
  const texts = lines.map(
    (line, i) => `<text x="640" y="${top + i * LINE_HEIGHT}" dy="0.35em">${escape(line)}</text>`,
  )
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720" viewBox="0 0 1280 720">
<rect width="1280" height="720" fill="hsl(${hue} 50% 36%)"/>
<g fill="#fff" font-family="sans-serif" font-weight="bold" font-size="${FONT_SIZE}" text-anchor="middle">${texts.join('')}</g>
</svg>`
}
