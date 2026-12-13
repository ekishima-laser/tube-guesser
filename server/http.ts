import type { ApiErrorCode } from '../shared/types.ts'
import { ServiceError } from './errors.ts'

export type Env = {
  CACHE: KVNamespace
  YOUTUBE_API_KEY: string
  /** 遊べなくするチャンネルのID（カンマ区切り） */
  BLOCKED_CHANNELS?: string
}

const STATUS: Record<ApiErrorCode, number> = {
  invalid_input: 400,
  custom_url: 400,
  not_found: 404,
  blocked: 403,
  quota_exceeded: 503,
  upstream_error: 502,
}

export const errorResponse = (error: ApiErrorCode) =>
  Response.json({ error }, { status: STATUS[error], headers: { 'Cache-Control': 'no-store' } })

/**
 * 成功した応答を近くの拠点に1時間保存する。
 * KVへの書き込みが行き渡るまでの間に、同じチャンネルへのアクセスが集中してもAPIを呼ばずに済む。
 */
export async function respond(
  context: EventContext<Env, string, unknown>,
  cachePath: string,
  load: () => Promise<object | null>,
): Promise<Response> {
  const cacheKey = new URL(cachePath, context.request.url).href
  const cached = await caches.default.match(cacheKey)
  if (cached) return cached

  try {
    const data = await load()
    if (!data) return errorResponse('not_found')
    const response = Response.json(data, { headers: { 'Cache-Control': 'public, max-age=3600' } })
    context.waitUntil(caches.default.put(cacheKey, response.clone()))
    return response
  } catch (error) {
    console.error(error instanceof Error ? error.message : error)
    return errorResponse(error instanceof ServiceError ? error.code : 'upstream_error')
  }
}
