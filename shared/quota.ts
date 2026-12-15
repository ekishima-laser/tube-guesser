const DAY = 24 * 60 * 60 * 1000

const PACIFIC = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/Los_Angeles',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
})

/**
 * YouTube APIのクォータの日付（太平洋時間）と、次にリセットされる時刻。
 * リセットは太平洋時間の0時。夏時間に切り替わる日の0〜2時だけ、resetAt が1時間ずれる。
 */
export function quotaDay(now: number): { day: string; resetAt: number } {
  const p = Object.fromEntries(PACIFIC.formatToParts(now).map(({ type, value }) => [type, value]))
  const elapsed = ((Number(p.hour) * 60 + Number(p.minute)) * 60 + Number(p.second)) * 1000
  return { day: `${p.year}-${p.month}-${p.day}`, resetAt: now - (now % 1000) - elapsed + DAY }
}
