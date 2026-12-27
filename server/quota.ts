import { quotaDay } from '../shared/quota.ts'
import { LimitError } from './youtube.ts'

const DAY = 24 * 60 * 60 * 1000
/** YouTube Data API の1日のクォータ */
const DAILY_QUOTA = 10_000
/** 新規チャンネル用に取り置く量。リセット直後の値で、リセットまでの時間に比例して減らす */
const RESERVE = 5_000
/** 1つのIPアドレスが1日に使える量 */
const CLIENT_QUOTA = 500

/** YouTube APIの日ごとの使用量 */
export type Usage = {
  get(day: string): Promise<number>
  add(day: string, units: number): Promise<void>
}

/** 利用者（IPアドレス）ごとの使用量も扱う */
export type ClientUsage = Usage & { getClient(day: string): Promise<number> }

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

/**
 * 全体か、この利用者の使用量が上限に達していれば LimitError にする。
 * 使用量を読めないときは、遊べなくならないよう制限しない
 */
export async function checkLimit(usage: ClientUsage, now: number) {
  const { day } = quotaDay(now)
  let used: [number, number]
  try {
    used = await Promise.all([usage.get(day), usage.getClient(day)])
  } catch (error) {
    console.error('limit check failed', error)
    return
  }
  if (used[0] >= DAILY_QUOTA) throw new LimitError('quota_exceeded', 'daily quota used up')
  if (used[1] >= CLIENT_QUOTA) throw new LimitError('client_limit', 'client quota used up')
}

export async function recordUsage(usage: Usage, units: number, now: number) {
  if (!units) return
  try {
    await usage.add(quotaDay(now).day, units)
  } catch (error) {
    console.error('usage write failed', error)
  }
}

/**
 * D1に、日ごとの合計と利用者ごとの使用量を記録する。表は最初の記録のときに作る。
 * clientOf はその日の利用者のid。前日までの利用者ごとの記録は、次に記録するときに消す
 */
export const d1Usage = (
  db: D1Database,
  clientOf: (day: string) => Promise<string>,
): ClientUsage => ({
  async get(day) {
    const row = await db
      .prepare('SELECT units FROM quota_usage WHERE day = ?')
      .bind(day)
      .first<{ units: number }>()
    return row?.units ?? 0
  },
  async getClient(day) {
    const row = await db
      .prepare('SELECT units FROM client_usage WHERE day = ? AND client = ?')
      .bind(day, await clientOf(day))
      .first<{ units: number }>()
    return row?.units ?? 0
  },
  async add(day, units) {
    const client = await clientOf(day)
    await db.batch([
      db.prepare(
        'CREATE TABLE IF NOT EXISTS quota_usage (day TEXT PRIMARY KEY, units INTEGER NOT NULL)',
      ),
      // 書き込む行数を増やさないよう、索引を別に持たない表にする
      db.prepare(
        'CREATE TABLE IF NOT EXISTS client_usage (day TEXT, client TEXT, units INTEGER NOT NULL, PRIMARY KEY (day, client)) WITHOUT ROWID',
      ),
      db
        .prepare(
          'INSERT INTO quota_usage (day, units) VALUES (?1, ?2) ON CONFLICT (day) DO UPDATE SET units = units + ?2',
        )
        .bind(day, units),
      db
        .prepare(
          'INSERT INTO client_usage (day, client, units) VALUES (?1, ?2, ?3) ON CONFLICT (day, client) DO UPDATE SET units = units + ?3',
        )
        .bind(day, client, units),
      db.prepare('DELETE FROM client_usage WHERE day < ?').bind(day),
    ])
  },
})
