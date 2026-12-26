import { expect, test } from 'vitest'
import { loadDummy, parseCsv, parseVideos } from './data.ts'

const HEADER = '投稿日,種類,タイトル,再生回数,長さ,サムネイル\n'
const parse = (rows: string) => parseVideos(HEADER + rows, (name) => name === 'a.png')

test('引用符で囲んだ値を読む', () => {
  expect(parseCsv('a,"b,""c""",\r\nd')).toEqual([['a', 'b,"c"', ''], ['d']])
})

test('指定した値を使い、新しい順に並べる', () => {
  const { videos, images } = parse(
    '2026/1/2,ライブ,古い,"1,234",1:02:03,\n\n2026-12-20,動画,新しい,,,a.png\n',
  )
  expect(videos.map((v) => v.title)).toEqual(['新しい', '古い'])
  expect(videos[1]).toMatchObject({ type: 'live', details: { viewCount: 1234, duration: 3723 } })
  expect(videos[1].publishedAt).toMatch(/^2026-01-02T/)
  expect([...images]).toEqual([[videos[0].id, 'a.png']])
})

test('空欄の値は毎回同じになる', () => {
  const row = '2026-12-20,ショート,題名,,,\n'
  expect(parse(row)).toEqual(parse(row))
  expect(parse(row).videos[0].details!.duration).toBeLessThan(60)
})

test.each([
  ['2026-02-30,動画,題名,,,', '投稿日'],
  ['2026-12-20,映画,題名,,,', '種類'],
  ['2026-12-20,動画,,,,', 'タイトル'],
  ['2026-12-20,動画,題名,多い,,', '再生回数'],
  ['2026-12-20,動画,題名,,12分,', '長さ'],
  ['2026-12-20,動画,題名,,,b.png', 'b.png'],
])('間違いのある行を知らせる: %s', (row, message) => {
  expect(() => parse(row)).toThrow(new RegExp(`2行目.*${message}`))
})

test('用意したファイルを読める', () => {
  expect(loadDummy().videos.length).toBeGreaterThan(0)
})
