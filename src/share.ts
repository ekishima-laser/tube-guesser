import type { Channel } from '../shared/types.ts'
import { formatScore } from './format.ts'
import { settingsQuery, type Settings } from './game/settings.ts'
import { totalScore } from './game/score.ts'
import { siteUrl } from './platform.ts'

export const channelPath = (channel: Channel) => `/?c=${encodeURI(channel.handle ?? channel.id)}`
/** 共有用リンク。出題設定も付ける */
export const channelUrl = (channel: Channel, settings: Settings) =>
  siteUrl(channelPath(channel) + settingsQuery(settings))

export const shareText = (channel: Channel, score: number, questionCount: number) =>
  `「${channel.title}」の動画の投稿時期を当てるゲームで、${questionCount}問${formatScore(totalScore(questionCount))}点中${formatScore(score)}点でした！\n#つべげっさー`

export const xPostUrl = (text: string, url: string) =>
  `https://x.com/intent/post?${new URLSearchParams({ text, url })}`
