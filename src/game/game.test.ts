import { describe, expect, test } from 'vitest'
import type { Video, VideoType } from '../../shared/types.ts'
import { hasDate } from './datedTitle.ts'
import { groupByMonth, monthTarget, yearTarget } from './months.ts'
import { formatDuration, formatGap, formatViews } from '../format.ts'
import {
  initialReveal,
  mediaLoss,
  revealAt,
  revealLosses,
  revealNext,
  shownCount,
  splitTitle,
  titleLoss,
} from './reveal.ts'
import { answerOf } from './game.ts'
import { listCandidates, listVideos, pickQuestions, popularity, wordsOf } from './questions.ts'
import { missLoss, missRatio, scoreBreakdown, timeLoss } from './score.ts'
import { DEFAULT_SETTINGS, settingsFromQuery, settingsQuery, type Settings } from './settings.ts'

const DAY = 24 * 60 * 60 * 1000
const NOW = Date.parse('2026-01-01T00:00:00Z')

const video = (id: number | string, daysAgo: number, type: VideoType = 'video', title = '') =>
  ({ id: `${id}`, title, type, publishedAt: new Date(NOW - daysAgo * DAY).toISOString() }) as Video

/** count 文字のタイトル */
const chars = (count: number) => Array.from({ length: count }, () => 'あ')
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

  test('地域制限・年齢制限・子ども向けの動画と、詳細を取得できなかった動画は出題しないが、リストには残す', () => {
    const details = { viewCount: 1, duration: 1, ageRestricted: false, madeForKids: false }
    const videos: Video[] = [
      { ...video('ok', 1), details },
      { ...video('pending', 2) },
      { ...video('region', 3), details: { ...details, regionRestriction: { blocked: ['JP'] } } },
      { ...video('age', 4), details: { ...details, ageRestricted: true } },
      { ...video('kids', 5), details: { ...details, madeForKids: true } },
      { ...video('gone', 6), details: null },
    ]
    expect(listCandidates(videos, DEFAULT_SETTINGS).map((v) => v.id)).toEqual(['ok', 'pending'])
    expect(listVideos(videos, DEFAULT_SETTINGS)).toHaveLength(6)
  })

  describe('再生回数の多い動画', () => {
    /** daysAgo 日前に投稿した、再生回数 viewCount の動画 */
    const viewed = (id: string, daysAgo: number, viewCount: number, type: VideoType = 'video') => ({
      ...video(id, daysAgo, type),
      details: { viewCount, duration: 60, ageRestricted: false, madeForKids: false },
    })
    /** 再生回数が少しずつ違う100本。i 番目は投稿から i + 10 日 */
    const hundred = () => Array.from({ length: 100 }, (_, i) => viewed(`v${i}`, i + 10, 1000 + i))
    const popular = { ...DEFAULT_SETTINGS, popular: true }
    const ids = (videos: Video[], settings: Settings) =>
      listCandidates(videos, settings, NOW).map((v) => v.id)

    test('突出度は、同じ種類の前後の動画の再生回数の中央値に対する倍率', () => {
      const videos = hundred()
      videos[50] = viewed('hit', 60, 10_000)
      // Shortsは別に比べるので、再生回数が多くても通常動画の基準を変えない
      videos.push(...Array.from({ length: 10 }, (_, i) => viewed(`s${i}`, 50 + i, 1e6, 'short')))
      const ratios = popularity(videos, NOW)
      expect(ratios.get(videos[50])).toBeCloseTo(10_001 / 1051)
      // 端では片側から補って20本と比べる
      expect(ratios.get(videos[0])).toBeCloseTo(1001 / 1011.5)
      expect(ratios.get(videos.at(-1)!)).toBeCloseTo(1e6 / 1e6)
    })

    test('投稿から7日未満の動画、詳細がない動画、比べる相手が5本未満の動画は判定しない', () => {
      const fresh = viewed('fresh', 6, 1e9)
      const pending = video('pending', 20)
      const lonely = Array.from({ length: 5 }, (_, i) => viewed(`l${i}`, 20 + i, 10, 'live'))
      const ratios = popularity([fresh, pending, ...hundred(), ...lonely], NOW)
      expect(ratios.size).toBe(100)
    })

    test('突出度の上位20%から出題し、足りなければ突出度の高い順に加える', () => {
      // 新しい順に、突出度が低くなる
      const videos = Array.from({ length: 100 }, (_, i) => viewed(`v${i}`, i + 10, 100_000 - i * 900))
      expect(ids(videos, popular)).toHaveLength(20)
      expect(ids(videos, { ...popular, count: 20 })).toHaveLength(20)
      expect(ids(videos, { ...popular, count: 'all' })).toHaveLength(20)
      const small = videos.slice(0, 30)
      expect(ids(small, popular)).toEqual(small.slice(0, 6).map((v) => v.id))
      expect(ids(small, { ...popular, count: 10 })).toEqual(small.slice(0, 10).map((v) => v.id))
      expect(ids(small, { ...popular, count: 'all' })).toHaveLength(6)
    })

    test('最初の動画を必ず出題する設定では、最も古い動画も出題する', () => {
      const videos = Array.from({ length: 30 }, (_, i) => viewed(`v${i}`, i + 10, 100_000 - i * 900))
      const settings = { ...popular, count: 'all' as const, includeFirst: true }
      expect(ids(videos, settings)).toEqual([...videos.slice(0, 6), videos[29]].map((v) => v.id))
      const questions = pickQuestions(videos, settings, Math.random, NOW)!
      expect(questions.map((v) => v.id).toSorted()).toEqual(ids(videos, settings).toSorted())
    })
  })

  test('指定した言葉で出題を絞り込み、リストには残す', () => {
    const videos = [
      video('a', 1, 'video', '【歌ってみた】新曲'),
      video('b', 2, 'video', 'ゲーム実況 Part1'),
      video('c', 3, 'video', 'ＰＡＲＴ２ 雑談'),
    ]
    const ids = (settings: Partial<Settings>) =>
      listCandidates(videos, { ...DEFAULT_SETTINGS, ...settings }).map((v) => v.id)
    // 全角・半角と大文字・小文字は区別しない
    expect(ids({ excludeWord: { on: true, word: 'part' } })).toEqual(['a'])
    expect(ids({ includeWord: { on: true, word: ' 歌って ' } })).toEqual(['a'])
    expect(ids({ includeWord: { on: true, word: 'part' }, excludeWord: { on: true, word: '雑談' } })).toEqual(['b'])
    // オフか言葉が空なら絞り込まない
    expect(ids({ excludeWord: { on: false, word: 'part' }, includeWord: { on: true, word: ' ' } })).toHaveLength(3)
    expect(listVideos(videos, { ...DEFAULT_SETTINGS, includeWord: { on: true, word: '歌' } })).toHaveLength(3)
  })

  test('言葉は「、」か「,」で区切って複数指定でき、いずれかを含むかで判定する', () => {
    const videos = [
      video('a', 1, 'video', '【歌ってみた】新曲'),
      video('b', 2, 'video', 'ゲーム実況 Part1'),
      video('c', 3, 'video', 'ＰＡＲＴ２ 雑談'),
    ]
    const ids = (settings: Partial<Settings>) =>
      listCandidates(videos, { ...DEFAULT_SETTINGS, ...settings }).map((v) => v.id)
    expect(ids({ excludeWord: { on: true, word: '歌、雑談' } })).toEqual(['b'])
    expect(ids({ includeWord: { on: true, word: ' 歌 ，ゲーム, ' } })).toEqual(['a', 'b'])
    expect(wordsOf({ on: true, word: '朝活、、 雑談 ,' })).toEqual(['朝活', '雑談'])
    expect(wordsOf({ on: false, word: '朝活' })).toEqual([])
  })

  test('1問だけ出題する設定は出題数より優先する', () => {
    expect(pickQuestions(many(30), { ...DEFAULT_SETTINGS, count: 20, trial: true })).toHaveLength(1)
  })

  test('最初の動画を必ず、順番を固定せずに出題する', () => {
    const positions = new Set<number>()
    for (let i = 0; i < 300; i++) {
      const picked = pickQuestions(many(100), { ...DEFAULT_SETTINGS, includeFirst: true })!
      positions.add(picked.findIndex((v) => v.id === '99'))
    }
    expect([...positions].sort()).toEqual([0, 1, 2, 3, 4])
  })

  test('選んだ動画を投稿の古い順・新しい順に出題する', () => {
    for (let i = 0; i < 50; i++) {
      const days = (order: Settings['order']) =>
        pickQuestions(many(100), { ...DEFAULT_SETTINGS, count: 20, order })!.map((v) => Number(v.id))
      const [oldest, newest] = [days('oldest'), days('newest')]
      expect(new Set(oldest).size).toBe(20)
      expect(oldest).toEqual(oldest.toSorted((a, b) => b - a))
      expect(newest).toEqual(newest.toSorted((a, b) => a - b))
    }
  })

  test.each(['recent', 'old'] as const)('偏り %s では片側の半分だけから、端に近いほど多く出題する', (bias) => {
    let near = 0
    for (let i = 0; i < 2000; i++) {
      const picked = pickQuestions(many(200), { ...DEFAULT_SETTINGS, bias })!
      // 偏らせる側の端からの順位
      const ranks = picked.map((v) => (bias === 'recent' ? Number(v.id) : 199 - Number(v.id)))
      expect(Math.max(...ranks)).toBeLessThan(100)
      near += ranks.filter((rank) => rank < 50).length
    }
    // 重みは端から200, 199, …, 101
    expect(Math.abs(near / 10_000 - 8775 / 15_050)).toBeLessThan(0.04)
  })

  test('偏りがあるとき、半分で出題数に足りなければ続きの動画を加える', () => {
    const ids = (count: number, settings: Partial<Settings>) =>
      listCandidates(many(count), { ...DEFAULT_SETTINGS, ...settings }).map((v) => Number(v.id))
    expect(ids(7, { bias: 'recent' })).toEqual([0, 1, 2, 3, 4])
    expect(ids(7, { bias: 'old' })).toEqual([2, 3, 4, 5, 6])
    expect(ids(7, { bias: 'recent', count: 'all' })).toEqual([0, 1, 2, 3])
    expect(pickQuestions(many(4), { ...DEFAULT_SETTINGS, bias: 'recent' })).toBeNull()
  })

  test('最近の動画に偏らせても、最初の動画を必ず出題する', () => {
    const settings = { ...DEFAULT_SETTINGS, bias: 'recent' as const, includeFirst: true }
    for (let i = 0; i < 50; i++) {
      const ids = pickQuestions(many(100), settings)!.map((v) => Number(v.id))
      expect(ids).toContain(99)
      expect(ids.filter((id) => id < 50)).toHaveLength(4)
    }
    expect(pickQuestions(many(10), { ...settings, count: 'all' })).toHaveLength(6)
  })
})

describe('得点', () => {
  // 出題動画は1000日前に投稿
  const question = video('q', 1000)

  test('基準秒数を過ぎたら1秒ごとに10点減り、最大600点', () => {
    // 400本なら基準は60秒
    expect(timeLoss(60, 400)).toBe(0)
    expect(timeLoss(60.9, 400)).toBe(0)
    expect(timeLoss(61, 400)).toBe(10)
    expect(timeLoss(75.5, 400)).toBe(150)
    expect(timeLoss(1000, 400)).toBe(600)
  })

  test('ずれは投稿日時の差を経過日数で割った割合で減る', () => {
    expect(missRatio(question, question, NOW)).toBe(0)
    expect(missRatio(question, video('a', 900), NOW)).toBeCloseTo(0.1)
    expect(missLoss(missRatio(question, video('a', 1100), NOW))).toBe(200)
    expect(missRatio(question, video('a', 3000), NOW)).toBe(1)
    // 古い動画ほど同じ差でも減点が小さい
    expect(missRatio(video('old', 3000), video('a', 2900), NOW)).toBeLessThan(
      missRatio(question, video('a', 900), NOW),
    )
    // 経過日数は30日未満でも30日として扱う
    expect(missRatio(video('new', 1), video('a', 4), NOW)).toBeCloseTo(0.1)
  })

  test('回答から各減点と得点を出す', () => {
    // 400本なら基準は60秒。75.5秒で−150、1100日前の動画を選んで−200、サムネイルで−200、10文字開けて−200
    const answer = answerOf({
      question,
      picked: video('a', 1100),
      seconds: 75.5,
      reveal: { media: 2, title: revealNext(initialReveal(chars(40), false).title, 10), free: 5 },
      titleLength: 40,
      listLength: 400,
      now: NOW,
    })
    expect(answer.gap).toBe(100 * DAY)
    expect(answer.breakdown).toEqual({
      timeLoss: 150,
      missLoss: 200,
      mediaLoss: 200,
      titleLoss: 200,
      score: 1250,
    })
  })

  test('得点は満点から減点を引いたもので、0点を下回らない', () => {
    expect(scoreBreakdown({ timeLoss: 150, missLoss: 200, mediaLoss: 400, titleLoss: 300 })).toEqual(
      { timeLoss: 150, missLoss: 200, mediaLoss: 400, titleLoss: 300, score: 950 },
    )
    expect(scoreBreakdown({ timeLoss: 600, missLoss: 1800, mediaLoss: 200, titleLoss: 0 })).toEqual(
      { timeLoss: 600, missLoss: 1800, mediaLoss: 200, titleLoss: 0, score: 0 },
    )
  })
})

describe('情報の表示', () => {
  test('タイトルは5文字から開き、文字数を超えない', () => {
    const title = initialReveal(chars(40), false).title
    expect(shownCount(title)).toBe(5)
    expect(shownCount(initialReveal(chars(3), false).title)).toBe(3)
    expect(shownCount(revealNext(title, 1))).toBe(6)
    expect(shownCount(revealNext(title, 10))).toBe(15)
    expect(shownCount(revealNext(revealNext(title, 30), 10))).toBe(40)
  })

  test('任意の位置の文字を開け、前から開くときは見えていない文字を飛ばさない', () => {
    const title = revealAt(initialReveal(chars(10), false).title, 7)
    expect(title[7]).toBe(true)
    expect(shownCount(title)).toBe(6)
    expect(revealNext(title, 3).map(Number)).toEqual([1, 1, 1, 1, 1, 1, 1, 1, 1, 0])
  })

  test('「【」「】」をはじめから見せる設定では、それらを減点に含めない', () => {
    const title = splitTitle('【告知】新曲【MV】公開')
    expect(initialReveal(title, false).title.map(Number)).toEqual([1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0])
    const reveal = initialReveal(title, true)
    expect(reveal.title.map(Number)).toEqual([1, 1, 1, 1, 1, 0, 1, 0, 0, 1, 0, 0])
    expect(reveal.free).toBe(7)
    expect(revealLosses(reveal).titleLoss).toBe(0)
    expect(revealLosses({ ...reveal, title: revealNext(reveal.title, 2) }).titleLoss).toBe(40)
  })

  test('絵文字は1文字として数える', () => {
    expect(splitTitle('あ👨‍👩‍👧🇯🇵')).toEqual(['あ', '👨‍👩‍👧', '🇯🇵'])
  })

  test('サムネイルは1段階100点、動画は200点、タイトルは1文字20点（最大600点）減る', () => {
    expect(mediaLoss({ media: 0, title: [], free: 0 })).toBe(0)
    expect(mediaLoss({ media: 1, title: [], free: 0 })).toBe(100)
    expect(mediaLoss({ media: 2, title: [], free: 0 })).toBe(200)
    expect(mediaLoss({ media: 3, title: [], free: 0 })).toBe(400)
    expect(titleLoss(0)).toBe(0)
    expect(titleLoss(15)).toBe(300)
    expect(titleLoss(35)).toBe(600)
  })

  test('日時の差の表示', () => {
    const day = 86_400_000
    expect(formatGap(0)).toBe('なし')
    expect(formatGap(day / 2)).toBe('1日未満')
    expect(formatGap(12 * day)).toBe('12日')
    expect(formatGap(100 * day)).toBe('3か月')
    expect(formatGap(400 * day)).toBe('1年1か月')
    expect(formatGap(731 * day)).toBe('2年')
  })

  test('再生回数と長さの表示', () => {
    expect(formatViews(999)).toBe('999回再生')
    expect(formatViews(12_345)).toBe('1.2万回再生')
    expect(formatDuration(65)).toBe('1:05')
    expect(formatDuration(3723)).toBe('1:02:03')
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

describe('共有リンクの出題設定', () => {
  const roundTrip = (settings: Settings) =>
    settingsFromQuery(new URLSearchParams(settingsQuery(settings).slice(1)))

  test('出題設定を短く詰めて復元し、言葉と配信者向けの設定はオフにする', () => {
    const settings: Settings = {
      count: 'all',
      types: ['video', 'live'],
      bias: 'old',
      order: 'newest',
      includeFirst: true,
      excludeDated: true,
      showBrackets: true,
      popular: true,
      excludeWord: { on: true, word: ' 朝活 ' },
      includeWord: { on: false, word: '雑談' },
      commentSpace: true,
      faceSpace: true,
      trial: true,
    }
    expect(settingsQuery(settings)).toMatch(/^&s=...$/)
    expect(roundTrip(settings)).toEqual({
      ...settings,
      excludeWord: { on: false, word: '' },
      includeWord: { on: false, word: '' },
      commentSpace: false,
      faceSpace: false,
      trial: false,
    })
  })

  test('順番の設定がない2文字のリンクも使える', () => {
    const code = settingsQuery({ ...DEFAULT_SETTINGS, count: 20, popular: true }).slice(1, -1)
    expect(settingsFromQuery(new URLSearchParams(code))).toEqual({
      ...DEFAULT_SETTINGS,
      count: 20,
      popular: true,
    })
  })

  test('初期値でも出題設定を付け、読めない値は使わない', () => {
    expect(roundTrip({ ...DEFAULT_SETTINGS, faceSpace: true })).toEqual(DEFAULT_SETTINGS)
    expect(settingsFromQuery(new URLSearchParams('c=@a'))).toBeNull()
    expect(settingsFromQuery(new URLSearchParams('s=!!'))).toBeNull()
  })
})
