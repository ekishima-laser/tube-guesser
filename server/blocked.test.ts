import { expect, test } from 'vitest'
import { isBlocked } from './blocked.ts'

const ID = 'UC' + 'a'.repeat(22)

test('カンマ区切りのリストに含まれるチャンネルを除外する', () => {
  expect(isBlocked(`UC${'b'.repeat(22)}, ${ID}`, ID)).toBe(true)
  expect(isBlocked(`UC${'b'.repeat(22)}`, ID)).toBe(false)
  expect(isBlocked('', ID)).toBe(false)
  expect(isBlocked(undefined, ID)).toBe(false)
})
