import { getChannelVideos } from '../../server/channels.ts'
import { errorResponse, respond, type Env } from '../../server/http.ts'
import { isChannelId } from '../../server/input.ts'
import { createYouTube } from '../../server/youtube.ts'

/** GET /api/videos?id=（チャンネルID） */
export const onRequestGet: PagesFunction<Env> = (context) => {
  const id = new URL(context.request.url).searchParams.get('id') ?? ''
  if (!isChannelId(id)) return errorResponse('invalid_input')

  return respond(context, `/api/videos?id=${id}`, () =>
    getChannelVideos(createYouTube(context.env.YOUTUBE_API_KEY), context.env.CACHE, id),
  )
}
