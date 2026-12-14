import { describe, expect, test } from 'vitest'
import type { Video, VideoType } from '../../shared/types.ts'
import { hasDate } from './datedTitle.ts'
import { groupByMonth, monthTarget, yearTarget } from './months.ts'
import { initialReveal, nextTitle, revealPenalty, splitTitle } from './reveal.ts'
import { listVideos, pickQuestions } from './questions.ts'
import { baseScore, maxScores, missRatio, scoreBreakdown, scoreOf } from './score.ts'
import { DEFAULT_SETTINGS } from './settings.ts'

const DAY = 24 * 60 * 60 * 1000
const NOW = Date.parse('2026-01-01T00:00:00Z')

const video = (id: number | string, daysAgo: number, type: VideoType = 'video', title = '') =>
  ({ id: `${id}`, title, type, publishedAt: new Date(NOW - daysAgo * DAY).toISOString() }) as Video

const many = (count: number) => Array.from({ length: count }, (_, i) => video(i, i))

describe('日付の判定', () => {
  test.each([
    '2024/1/2の配信', '2024年1月2日', '2024年の振り返り', '2024年3月', '1月2日の日記', '１月２日',
    '2024-01-02', '2024.1.2', '20240102 雑談', '24.01.02', '【4/1】お知らせ', '4/1(月)', '2024/03',
    '1/2/2024', '令和6年', '平成元年', 'Jan 2', 'January 2nd, 2024', 'March 2024', '2 Jan vlog',
  ])('日付あり: %s', (title) => expect(hasDate(title)).toBe(true))

  test.each([
    '普通のタイトル', '24/7 lofi radio', '第12回', '3か月続けた結果', '1.5倍速', 'v1.2.3', '100日後',
    '2000円で買えるもの', '電話番号 0120-123-456', '13/45', 'Maybe 5 reasons', '1/100スケール', '',
  ])('日付なし: %s', (title) => expect(hasDate(title)).toBe(false))
})

describe('出題', () => {
  test('重複なく5問選ぶ', () => {
    for (let i = 0; i < 200; i++) {
      const ids = pickQuestions(many(6), { ...DEFAULT_SETTINGS, bias: 'old' })!.map((v) => v.id)
      expect(new Set(ids).size).toBe(5)
    }
  })

  test('候補が出題数未満なら出題しない', () => {
    expect(pickQuestions(many(4), DEFAULT_SETTINGS)).toBeNull()
    expect(pickQuestions(many(5), DEFAULT_SETTINGS)).toHaveLength(5)
    expect(pickQuestions(many(19), { ...DEFAULT_SETTINGS, count: 20 })).toBeNull()
    expect(pickQuestions(many(30), { ...DEFAULT_SETTINGS, count: 20 })).toHaveLength(20)
  })

  test('すべての動画を出題する', () => {
    const settings = { ...DEFAULT_SETTINGS, count: 'all' as const, includeFirst: true }
    const ids = pickQuestions(many(37), settings)!.map((v) => v.id)
    expect(new Set(ids).size).toBe(37)
    expect(pickQuestions([], { ...DEFAULT_SETTINGS, count: 'all' })).toBeNull()
  })

  test('選んだ種類だけを使う', () => {
    const videos = [...many(5), video('s', 9, 'short')]
    const settings = { ...DEFAULT_SETTINGS, types: ['video' as const] }
    expect(listVideos(videos, settings)).toHaveLength(5)
    expect(pickQuestions(videos, settings)!.some((v) => v.id === 's')).toBe(false)
  })

  test('日付を含む動画は出題しないが、リストには残す', () => {
    const videos = [...many(5), video('d', 9, 'video', '2024/1/2')]
    const settings = { ...DEFAULT_SETTINGS, excludeDated: true }
    expect(pickQuestions(videos, settings)!.some((v) => v.id === 'd')).toBe(false)
    expect(listVideos(videos, settings)).toHaveLength(6)
  })

  test('最初の動画を必ず、順番を固定せずに出題する', () => {
    const positions = new Set<number>()
    for (let i = 0; i < 300; i++) {
      const picked = pickQuestions(many(100), { ...DEFAULT_SETTINGS, includeFirst: true })!
      positions.add(picked.findIndex((v) => v.id === '99'))
    }
    expect([...positions].sort()).toEqual([0, 1, 2, 3, 4])
  })

  test.each([
    ['recent', 0.75],
    ['even', 0.5],
    ['old', 0.25],
  ] as const)('偏り %s では新しい半分が約 %d を占める', (bias, expected) => {
    let recent = 0
    for (let i = 0; i < 2000; i++) {
      const picked = pickQuestions(many(200), { ...DEFAULT_SETTINGS, bias })!
      recent += picked.filter((v) => Number(v.id) < 100).length
    }
    expect(Math.abs(recent / 10_000 - expected)).toBeLessThan(0.04)
  })
})

describe('得点', () => {
  test('満点の合計は5問で10,000点で、古い動画ほど高い', () => {
    const scores = maxScores([30, 365, 1095, 2190, 3650].map((d) => video(d, d)), NOW)
    expect(scores.reduce((a, b) => a + b)).toBe(10_000)
    expect([...scores].sort((a, b) => a - b)).toEqual(scores)
    expect(scores[4] / scores[0]).toBeCloseTo(2, 1)

    for (let i = 0; i < 200; i++) {
      const random = Array.from({ length: 5 }, (_, n) => video(n, Math.random() * 5000))
      expect(maxScores(random, NOW).reduce((a, b) => a + b)).toBe(10_000)
    }
  })

  test('満点は基礎点数とほぼ同じかそれ以上（丸めで1点下回ることがある）', () => {
    for (let i = 0; i < 200; i++) {
      const random = Array.from({ length: 5 }, (_, n) => video(n, Math.random() * 5000))
      const base = baseScore(random, NOW)
      expect(Math.min(...maxScores(random, NOW))).toBeGreaterThanOrEqual(base - 1)
      expect(base).toBeGreaterThanOrEqual(1000)
    }
  })

  test('満点の合計は1問2,000点で比例する', () => {
    const random = Array.from({ length: 20 }, (_, n) => video(n, Math.random() * 5000))
    expect(maxScores(random, NOW).reduce((a, b) => a + b)).toBe(40_000)
    expect(baseScore(random, NOW)).toBeGreaterThanOrEqual(1000)
  })

  test('すべて今投稿された動画でも計算できる', () => {
    expect(maxScores([0, 0, 0, 0, 0].map((d, i) => video(i, d)), NOW)).toEqual(Array(5).fill(2000))
  })

  test('基準秒数までは満点で、過ぎると減る', () => {
    // 400本なら基準は60秒
    expect(scoreOf(2000, 0, 400)).toBe(2000)
    expect(scoreOf(2000, 60, 400)).toBe(2000)
    expect(scoreOf(2000, 61, 400)).toBeLessThan(2000)
    expect(scoreOf(2000, 120, 400)).toBe(1000)
  })

  test('出題動画から離れるほど線形に減り、同じ側の端なら0点', () => {
    // 101本の50番目が出題動画
    expect(missRatio(50, 50, 101)).toBe(0)
    expect(missRatio(50, 0, 101)).toBe(1)
    expect(missRatio(50, 100, 101)).toBe(1)
    expect(missRatio(50, 25, 101)).toBe(0.5)
    // 出題動画が新しい側に寄っていても、それぞれの端までで測る
    expect(missRatio(10, 5, 101)).toBe(0.5)
    expect(missRatio(10, 55, 101)).toBe(0.5)
    expect(scoreOf(2000, 120, 400, 0.5)).toBe(500)
    expect(scoreOf(2000, 0, 400, 0.5, 0.2)).toBe(800)
  })

  test('減点の内訳は、合計すると満点との差になる', () => {
    // 400本なら基準は60秒。120秒で半分、ずれで半分、映像で10%、タイトルで20%
    expect(scoreBreakdown(2000, 120, 400, 0.5, 0.1, 0.2)).toEqual({
      timeLoss: 1000,
      missLoss: 500,
      mediaLoss: 50,
      titleLoss: 100,
      score: 350,
    })
    for (let i = 0; i < 200; i++) {
      const media = [0, 0.1, 0.2][i % 3]
      const b = scoreBreakdown(2347, Math.random() * 300, 818, Math.random(), media, Math.random() * 0.3)
      expect(b.timeLoss + b.missLoss + b.mediaLoss + b.titleLoss + b.score).toBe(2347)
      expect(Math.min(b.timeLoss, b.missLoss, b.mediaLoss, b.titleLoss)).toBeGreaterThanOrEqual(0)
    }
  })
})

describe('情報の表示', () => {
  test('タイトルは5文字から開き、文字数を超えない', () => {
    expect(initialReveal(40).title).toBe(5)
    expect(initialReveal(3).title).toBe(3)
    expect(nextTitle(5, 40, 1)).toBe(6)
    expect(nextTitle(5, 40, 10)).toBe(15)
    expect(nextTitle(35, 40, 10)).toBe(40)
  })

  test('絵文字は1文字として数える', () => {
    expect(splitTitle('あ👨‍👩‍👧🇯🇵')).toEqual(['あ', '👨‍👩‍👧', '🇯🇵'])
  })

  test('見えた割合で減点し、すべて開くと50%', () => {
    expect(revealPenalty(initialReveal(40), 40)).toBe(0)
    expect(revealPenalty({ media: 1, title: 5 }, 40)).toBeCloseTo(0.1)
    expect(revealPenalty({ media: 0, title: 22.5 }, 40)).toBeCloseTo(0.15)
    expect(revealPenalty({ media: 2, title: 40 }, 40)).toBeCloseTo(0.5)
    // 5文字以下のタイトルは最初からすべて見える
    expect(revealPenalty({ media: 0, title: 3 }, 3)).toBe(0)
  })
})

describe('年月での移動', () => {
  // 新しい順: 2025/5, 2025/1, 2024/4, 2024/3, 2024/2, 2023/12, 2023/3
  const months: [number, number][] = [
    [2025, 5], [2025, 1], [2024, 4], [2024, 3], [2024, 2], [2023, 12], [2023, 3],
  ]
  const videos = months.flatMap(([y, m], i) =>
    [10, 5].map((d) => ({
      id: `${i}-${d}`,
      title: '',
      publishedAt: new Date(y, m - 1, d).toISOString(),
      type: 'video' as const,
    })),
  )
  const groups = groupByMonth(videos)

  test('並び順のまま年月ごとにまとめる', () => {
    expect(groups.map((g) => [g.year, g.month, g.start])).toEqual(
      months.map(([y, m], i) => [y, m, i * 2]),
    )
  })

  test('隣の月へ移る', () => {
    expect(monthTarget(groups, 3, -1)).toBe(2)
    expect(monthTarget(groups, 3, 1)).toBe(4)
    expect(monthTarget(groups, 0, -1)).toBeNull()
    expect(monthTarget(groups, 6, 1)).toBeNull()
  })

  test('隣の年の、今の月に最も近い月へ移る', () => {
    // 2024年3月から
    expect(groups[yearTarget(groups, 3, -1)!]).toMatchObject({ year: 2025, month: 1 })
    expect(groups[yearTarget(groups, 3, 1)!]).toMatchObject({ year: 2023, month: 3 })
    // 2025年5月から先頭側には年がない
    expect(yearTarget(groups, 0, -1)).toBeNull()
  })
})
