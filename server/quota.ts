import { quotaDay } from '../shared/quota.ts'

const DAY = 24 * 60 * 60 * 1000
/** YouTube Data API の1日のクォータ */
const DAILY_QUOTA = 10_000
/** 新規チャンネル用に取り置く量。リセット直後の値で、リセットまでの時間に比例して減らす */
const RESERVE = 5_000

/** YouTube APIの日ごとの使用量 */
export type Usage = {
  get(day: string): Promise<number>
  add(day: string, units: number): Promise<void>
}

/** 新規チャンネル用の取り置きを除いても、まだクォータに余裕があるか。わからないときは余裕なしとする */
export async function hasRoom(usage: Usage, now: number): Promise<boolean> {
  const { day, resetAt } = quotaDay(now)
  try {
    return (await usage.get(day)) < DAILY_QUOTA - (RESERVE * (resetAt - now)) / DAY
  } catch (error) {
    console.error('usage read failed', error)
    return false
  }
}

export async function recordUsage(usage: Usage, units: number, now: number) {
  if (!units) return
  try {
    await usage.add(quotaDay(now).day, units)
  } catch (error) {
    console.error('usage write failed', error)
  }
}

/** D1に日ごとの合計を記録する。表は最初の記録のときに作る */
export const d1Usage = (db: D1Database): Usage => ({
  async get(day) {
    const row = await db
      .prepare('SELECT units FROM quota_usage WHERE day = ?')
      .bind(day)
      .first<{ units: number }>()
    return row?.units ?? 0
  },
  async add(day, units) {
    await db.batch([
      db.prepare(
        'CREATE TABLE IF NOT EXISTS quota_usage (day TEXT PRIMARY KEY, units INTEGER NOT NULL)',
      ),
      db
        .prepare(
          'INSERT INTO quota_usage (day, units) VALUES (?1, ?2) ON CONFLICT (day) DO UPDATE SET units = units + ?2',
        )
        .bind(day, units),
    ])
  },
})
