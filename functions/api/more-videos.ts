import { isBlocked } from '../../server/blocked.ts'
import { extendChannelVideos } from '../../server/channels.ts'
import { errorResponse, respond, withYouTube, type Env } from '../../server/http.ts'
import { isChannelId } from '../../server/input.ts'

/**
 * GET /api/more-videos?id=（チャンネルID）。/api/videos の動画を増やす。
 * 呼び出すたびに結果が変わるため、拠点には保存しない
 */
export const onRequestGet: PagesFunction<Env> = (context) => {
  const { env } = context
  const id = new URL(context.request.url).searchParams.get('id') ?? ''
  if (!isChannelId(id)) return errorResponse('invalid_input')
  if (isBlocked(env.BLOCKED_CHANNELS, id)) return errorResponse('blocked')

  return respond(() =>
    withYouTube(context, (youtube, usage) =>
      extendChannelVideos(youtube, env.CACHE, usage, id),
    ),
  )
}
