/** 同じ利用者とみなすIPアドレスの範囲。IPv6は1契約に /64 が割り当てられるため、前半だけを使う */
export function clientNetwork(ip: string): string {
  if (!ip.includes(':') || ip.includes('.')) return ip
  const [head, tail] = ip.toLowerCase().split('::')
  const groups = head ? head.split(':') : []
  if (tail !== undefined) {
    const rest = tail ? tail.split(':') : []
    groups.push(...Array<string>(Math.max(0, 8 - groups.length - rest.length)).fill('0'), ...rest)
  }
  return groups
    .slice(0, 4)
    .map((group) => group.replace(/^0+(?=.)/, ''))
    .join(':')
}

/**
 * IPアドレスの代わりに保存する値。secret がなければ元のIPアドレスを割り出せない。
 * 日付も混ぜて、別の日の値と結び付かないようにする
 */
export async function clientId(ip: string, day: string, secret: string): Promise<string> {
  const encoder = new TextEncoder()
  const algorithm = { name: 'HMAC', hash: 'SHA-256' }
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), algorithm, false, ['sign'])
  const message = encoder.encode(`client:${day}:${clientNetwork(ip)}`)
  const hash = new Uint8Array(await crypto.subtle.sign('HMAC', key, message))
  return Array.from(hash.slice(0, 16), (byte) => byte.toString(16).padStart(2, '0')).join('')
}
