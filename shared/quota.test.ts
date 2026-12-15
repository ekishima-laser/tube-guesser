import { expect, test } from 'vitest'
import { quotaDay } from './quota.ts'

test('夏時間は太平洋時間の0時（日本時間16時）にリセットされる', () => {
  expect(quotaDay(Date.parse('2026-07-01T06:59:59.500Z'))).toEqual({
    day: '2026-06-30',
    resetAt: Date.parse('2026-07-01T07:00:00Z'),
  })
})

test('夏時間以外は太平洋時間の0時（日本時間17時）にリセットされる', () => {
  expect(quotaDay(Date.parse('2026-01-15T08:00:00Z'))).toEqual({
    day: '2026-01-15',
    resetAt: Date.parse('2026-01-16T08:00:00Z'),
  })
})
