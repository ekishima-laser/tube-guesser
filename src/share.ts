import type { Channel } from '../shared/types.ts'
import { formatScore } from './format.ts'
import { TOTAL_SCORE } from './game/score.ts'

export const channelPath = (channel: Channel) => `/?c=${encodeURI(channel.handle ?? channel.id)}`
export const channelUrl = (channel: Channel) => location.origin + channelPath(channel)

export const shareText = (channel: Channel, score: number) =>
  `「${channel.title}」の動画の投稿時期を当てるゲームで、${formatScore(TOTAL_SCORE)}点中${formatScore(score)}点でした！\n#つべげっさー`

export const xPostUrl = (text: string, url: string) =>
  `https://x.com/intent/post?${new URLSearchParams({ text, url })}`
