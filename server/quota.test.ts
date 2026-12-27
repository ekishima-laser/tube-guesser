import { expect, test, vi } from 'vitest'
import { checkLimit, hasRoom, recordUsage, type Usage } from './quota.ts'

/** 太平洋時間 2026-01-15 0時（リセット直後） */
const RESET = Date.parse('2026-01-15T08:00:00Z')
const HOUR = 60 * 60 * 1000

const usageOf = (used: number): Usage => ({ get: async () => used, add: vi.fn(async () => {}) })

test('リセット直後は、使用量5,000未満なら余裕がある', async () => {
  expect(await hasRoom(usageOf(4999), RESET)).toBe(true)
  expect(await hasRoom(usageOf(5000), RESET)).toBe(false)
})

test('リセットが近いほど、新規チャンネル用の取り置きを減らす', async () => {
  expect(await hasRoom(usageOf(7499), RESET + 12 * HOUR)).toBe(true)
  expect(await hasRoom(usageOf(7500), RESET + 12 * HOUR)).toBe(false)
  expect(await hasRoom(usageOf(9500), RESET + 23 * HOUR)).toBe(true)
})

test('使用量を読めなければ余裕なしとする', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  const usage: Usage = { get: () => Promise.reject(new Error('down')), add: async () => {} }
  expect(await hasRoom(usage, RESET)).toBe(false)
})

test('使用量は太平洋時間の日付ごとに記録し、使っていなければ記録しない', async () => {
  const usage = usageOf(0)
  await recordUsage(usage, 0, RESET)
  expect(usage.add).not.toHaveBeenCalled()

  await recordUsage(usage, 25, RESET - 1)
  expect(usage.add).toHaveBeenCalledWith('2026-01-14', 25)
})

const clientUsage = (total: number, client: number) => ({
  ...usageOf(total),
  getClient: async () => client,
})

test('1つのIPアドレスが1日に使えるのは500ユニットまでにする', async () => {
  await expect(checkLimit(clientUsage(5000, 499), RESET)).resolves.toBeUndefined()
  await expect(checkLimit(clientUsage(5000, 500), RESET)).rejects.toMatchObject({
    code: 'client_limit',
  })
})

test('全体のクォータを使い切ったら、APIを呼ばずに受付終了とする', async () => {
  await expect(checkLimit(clientUsage(10_000, 0), RESET)).rejects.toMatchObject({
    code: 'quota_exceeded',
  })
})

test('使用量を読めなければ制限しない', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  const usage = { ...clientUsage(0, 0), getClient: () => Promise.reject(new Error('down')) }
  await expect(checkLimit(usage, RESET)).resolves.toBeUndefined()
})
