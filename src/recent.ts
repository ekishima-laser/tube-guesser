import type { Channel } from '../shared/types.ts'
import { storageKey } from './platform.ts'

const KEY = storageKey('recent-channels')
const LIMIT = 8
/** YouTube APIの規約上、30日を超えて保存できない */
const KEEP_FOR = 30 * 24 * 60 * 60 * 1000

type Entry = { channel: Channel; savedAt: number }

function load(): Entry[] {
  try {
    const entries = JSON.parse(localStorage.getItem(KEY) ?? '[]') as Entry[]
    return entries.filter((e) => Date.now() - e.savedAt < KEEP_FOR)
  } catch {
    return []
  }
}

function store(entries: Entry[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(entries))
  } catch {
    // 保存できない環境では履歴なしで動かす
  }
}

export function loadRecent(): Channel[] {
  const entries = load()
  store(entries) // 期限切れの履歴を端末から消す
  return entries.map((e) => e.channel)
}

export function saveRecent(channel: Channel) {
  const others = load().filter((e) => e.channel.id !== channel.id)
  store([{ channel, savedAt: Date.now() }, ...others].slice(0, LIMIT))
}

/** 履歴から1件消し、残りを返す */
export function removeRecent(channelId: string): Channel[] {
  const rest = load().filter((e) => e.channel.id !== channelId)
  store(rest)
  return rest.map((e) => e.channel)
}
