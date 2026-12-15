import { isBlocked } from '../../server/blocked.ts'
import { getChannelVideos } from '../../server/channels.ts'
import { errorResponse, respondCached, withYouTube, type Env } from '../../server/http.ts'
import { isChannelId } from '../../server/input.ts'

/** GET /api/videos?id=（チャンネルID） */
export const onRequestGet: PagesFunction<Env> = (context) => {
  const { env } = context
  const id = new URL(context.request.url).searchParams.get('id') ?? ''
  if (!isChannelId(id)) return errorResponse('invalid_input')
  if (isBlocked(env.BLOCKED_CHANNELS, id)) return errorResponse('blocked')

  return respondCached(context, `/api/videos?id=${id}`, () =>
    withYouTube(context, (youtube) => getChannelVideos(youtube, env.CACHE, id)),
  )
}
