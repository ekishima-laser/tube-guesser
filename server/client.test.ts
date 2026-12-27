import { expect, test } from 'vitest'
import { clientId, clientNetwork } from './client.ts'

test('IPv4はそのまま、IPv6は前半の64ビットで同じ利用者とみなす', () => {
  expect(clientNetwork('192.0.2.1')).toBe('192.0.2.1')
  expect(clientNetwork('2001:db8:1:2:3:4:5:6')).toBe('2001:db8:1:2')
  expect(clientNetwork('2001:0DB8:0001:0002::1')).toBe('2001:db8:1:2')
  expect(clientNetwork('2001:db8::1')).toBe('2001:db8:0:0')
  expect(clientNetwork('::1')).toBe('0:0:0:0')
})

test('保存する値は、同じ日の同じ利用者で同じになり、日付や鍵が違えば変わる', async () => {
  const id = await clientId('192.0.2.1', '2026-01-15', 'secret')
  expect(id).toMatch(/^[0-9a-f]{32}$/)
  expect(await clientId('192.0.2.1', '2026-01-15', 'secret')).toBe(id)
  expect(await clientId('192.0.2.2', '2026-01-15', 'secret')).not.toBe(id)
  expect(await clientId('192.0.2.1', '2026-01-16', 'secret')).not.toBe(id)
  expect(await clientId('192.0.2.1', '2026-01-15', 'other')).not.toBe(id)
})
