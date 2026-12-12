const Y = String.raw`(?:19|20)\d{2}`
const M = String.raw`(?:1[0-2]|0?[1-9])`
const D = String.raw`(?:3[01]|[12]\d|0?[1-9])`
const MM = String.raw`(?:1[0-2]|0[1-9])`
const DD = String.raw`(?:3[01]|[12]\d|0[1-9])`
const MONTH =
  '(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)'

/** 前後に数字や区切りが続くもの（長い番号や分数の一部など）を除く */
const standalone = (pattern: string) => String.raw`(?<![\d/.-])(?:${pattern})(?!\d|[/.-]\d)`

const DATED = new RegExp(
  [
    `(?<!\\d)${Y}年`, // 2024年、2024年1月2日
    String.raw`(?:令和|平成)(?:\d{1,2}|元)年`,
    `(?<!\\d)${M}月${D}日`,
    standalone(`${Y}([/.-])${M}\\1${D}`), // 2024/1/2
    standalone(`${Y}[/.-]${M}`), // 2024/1
    standalone(`${Y}${MM}${DD}`), // 20240102
    standalone(`\\d{2}([/.-])${MM}\\2${DD}`), // 24.01.02
    standalone(`${D}/${D}/${Y}`), // 1/2/2024
    standalone(`${M}/${D}`), // 1/2
    `\\b${MONTH}\\.? ?(?:${D}(?:st|nd|rd|th)?|${Y})\\b`, // Jan 2、January 2024
    `\\b${D}(?:st|nd|rd|th)? ${MONTH}\\b`, // 2 Jan
  ].join('|'),
  'i',
)

export const hasDate = (title: string) => DATED.test(title.normalize('NFKC'))
