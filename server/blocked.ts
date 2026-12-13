/** 環境変数 BLOCKED_CHANNELS（カンマ区切りのチャンネルID）に含まれていれば遊べなくする */
export const isBlocked = (blockedChannels: string | undefined, id: string) =>
  (blockedChannels ?? '').split(',').some((value) => value.trim() === id)
