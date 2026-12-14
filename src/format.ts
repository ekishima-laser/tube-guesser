import { DAY_MS } from './game/score.ts'

const DATE = new Intl.DateTimeFormat('ja-JP', { year: 'numeric', month: '2-digit', day: '2-digit' })

export const formatDate = (iso: string) => DATE.format(new Date(iso))
export const formatScore = (score: number) => score.toLocaleString('ja-JP')
export const formatSeconds = (seconds: number) => `${seconds.toFixed(1)}秒`

/** 日時の差を「N日」「Nか月」「N年Mか月」で表す */
export function formatGap(ms: number): string {
  if (ms === 0) return 'なし'
  const days = Math.floor(ms / DAY_MS)
  if (days < 1) return '1日未満'
  if (days < 31) return `${days}日`
  const months = Math.floor(days / 30.44)
  if (months < 12) return `${months}か月`
  const years = Math.floor(months / 12)
  return months % 12 ? `${years}年${months % 12}か月` : `${years}年`
}
