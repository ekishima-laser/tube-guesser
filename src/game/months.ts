import type { Video } from '../../shared/types.ts'

/** リスト内で同じ年月が続く範囲 */
export type MonthGroup = {
  year: number
  /** 1〜12 */
  month: number
  /** このグループの最初の動画の、リスト内の位置 */
  start: number
  videos: Video[]
}

/** 並んでいる順のまま、投稿された年月（端末の時刻）ごとにまとめる */
export function groupByMonth(videos: Video[]): MonthGroup[] {
  const groups: MonthGroup[] = []
  videos.forEach((video, i) => {
    const date = new Date(video.publishedAt)
    const year = date.getFullYear()
    const month = date.getMonth() + 1
    const last = groups.at(-1)
    if (last?.year === year && last.month === month) last.videos.push(video)
    else groups.push({ year, month, start: i, videos: [video] })
  })
  return groups
}

/** 隣の月（動画のある月）のグループ。direction は -1 でリストの先頭側、1 で末尾側 */
export function monthTarget(groups: MonthGroup[], current: number, direction: -1 | 1) {
  const target = current + direction
  return target >= 0 && target < groups.length ? target : null
}

/** 隣の年（動画のある年）のうち、今の月に最も近い月のグループ */
export function yearTarget(groups: MonthGroup[], current: number, direction: -1 | 1) {
  const { year, month } = groups[current]
  let best: number | null = null
  for (let i = current + direction; i >= 0 && i < groups.length; i += direction) {
    const group = groups[i]
    if (group.year === year) continue
    if (best !== null && group.year !== groups[best].year) break
    if (best === null || Math.abs(group.month - month) < Math.abs(groups[best].month - month)) {
      best = i
    }
  }
  return best
}
