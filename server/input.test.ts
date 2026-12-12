import { expect, test } from 'vitest'
import { parseChannelInput } from './input.ts'

const ID = 'UC' + 'a'.repeat(22)
const VIDEO = 'dQw4w9WgXcQ'

test.each([
  ['@example', 'handle', '@example'],
  [' ＠example ', 'handle', '@example'],
  ['youtube.com/@example', 'handle', '@example'],
  ['https://www.youtube.com/@example/videos?x=1', 'handle', '@example'],
  ['https://www.youtube.com/@%E3%83%86%E3%82%B9%E3%83%88', 'handle', '@テスト'],
  [ID, 'id', ID],
  [`https://youtube.com/channel/${ID}`, 'id', ID],
  [`https://www.youtube.com/watch?v=${VIDEO}&t=10`, 'video', VIDEO],
  [`https://m.youtube.com/watch?v=${VIDEO}`, 'video', VIDEO],
  [`youtu.be/${VIDEO}?si=abc`, 'video', VIDEO],
  [`https://www.youtube.com/shorts/${VIDEO}`, 'video', VIDEO],
  [`https://www.youtube.com/live/${VIDEO}`, 'video', VIDEO],
  ['https://www.youtube.com/c/example', 'error', 'custom_url'],
  ['https://www.youtube.com/user/example', 'error', 'custom_url'],
  ['', 'error', 'invalid_input'],
  ['@', 'error', 'invalid_input'],
  ['example', 'error', 'invalid_input'],
  ['https://example.com/@example', 'error', 'invalid_input'],
  ['https://youtube.com/watch?v=short', 'error', 'invalid_input'],
  ['https://youtube.com/%', 'error', 'invalid_input'],
])('%s', (raw, kind, value) => {
  expect(parseChannelInput(raw)).toEqual({ kind, value })
})
