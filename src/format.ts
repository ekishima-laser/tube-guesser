const DATE = new Intl.DateTimeFormat('ja-JP', { year: 'numeric', month: '2-digit', day: '2-digit' })

export const formatDate = (iso: string) => DATE.format(new Date(iso))
export const formatScore = (score: number) => score.toLocaleString('ja-JP')
export const formatSeconds = (seconds: number) => `${seconds.toFixed(1)}秒`
