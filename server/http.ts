import type { ApiErrorCode } from '../shared/types.ts'
import { clientId } from './client.ts'
import { ServiceError } from './errors.ts'
import { checkLimit, d1Usage, recordUsage, type Usage } from './quota.ts'
import { createYouTube, type YouTube } from './youtube.ts'

export type Env = {
  CACHE: KVNamespace
  /** YouTube APIの使用量の記録 */
  DB: D1Database
  YOUTUBE_API_KEY: string
  /** 遊べなくするチャンネルのID（カンマ区切り） */
  BLOCKED_CHANNELS?: string
}

type Context = EventContext<Env, string, unknown>

const STATUS: Record<ApiErrorCode, number> = {
  invalid_input: 400,
  custom_url: 400,
  not_found: 404,
  blocked: 403,
  quota_exceeded: 503,
  client_limit: 429,
  upstream_error: 502,
}

export const errorResponse = (error: ApiErrorCode) =>
  Response.json({ error }, { status: STATUS[error], headers: { 'Cache-Control': 'no-store' } })

/** load の結果を返す。null は404にする */
export async function respond(
  load: () => Promise<object | null>,
  cacheControl = 'no-store',
): Promise<Response> {
  try {
    const data = await load()
    if (!data) return errorResponse('not_found')
    return Response.json(data, { headers: { 'Cache-Control': cacheControl } })
  } catch (error) {
    console.error(error instanceof Error ? error.message : error)
    return errorResponse(error instanceof ServiceError ? error.code : 'upstream_error')
  }
}

/**
 * respond と同じく結果を返し、成功した応答を近くの拠点に1時間保存する。
 * KVへの書き込みが行き渡るまでの間に、同じチャンネルへのアクセスが集中してもAPIを呼ばずに済む。
 */
export async function respondCached(
  context: Context,
  cachePath: string,
  load: () => Promise<object | null>,
): Promise<Response> {
  const cacheKey = new URL(cachePath, context.request.url).href
  const cached = await caches.default.match(cacheKey)
  if (cached) return cached

  const response = await respond(load, 'public, max-age=3600')
  if (response.ok) context.waitUntil(caches.default.put(cacheKey, response.clone()))
  return response
}

/**
 * YouTube APIを使う処理を行い、使った量を記録する。失敗した呼び出しもクォータを消費するため記録する。
 * 使用量の上限は、最初にAPIを呼ぶ直前に1度だけ確認する。APIを呼ばずに済む処理は制限しない
 */
export async function withYouTube<T>(
  context: Context,
  run: (youtube: YouTube, usage: Usage) => Promise<T>,
): Promise<T> {
  const { env, request } = context
  const ip = request.headers.get('CF-Connecting-IP') ?? ''
  const usage = d1Usage(env.DB, (day) => clientId(ip, day, env.YOUTUBE_API_KEY))
  let calls = 0
  let checked: Promise<void> | undefined
  const youtube = createYouTube(env.YOUTUBE_API_KEY, async () => {
    await (checked ??= checkLimit(usage, Date.now()))
    calls++
  })
  try {
    return await run(youtube, usage)
  } finally {
    context.waitUntil(recordUsage(usage, calls, Date.now()))
  }
}
