import { findChannel } from '../../server/channels.ts'
import { errorResponse, respond, type Env } from '../../server/http.ts'
import { parseChannelInput } from '../../server/input.ts'
import { createYouTube } from '../../server/youtube.ts'

/** GET /api/channel?q=（@ハンドル・チャンネルURL・動画URL） */
export const onRequestGet: PagesFunction<Env> = (context) => {
  const input = parseChannelInput(new URL(context.request.url).searchParams.get('q') ?? '')
  if (input.kind === 'error') return errorResponse(input.value)

  const query = new URLSearchParams({ [input.kind]: input.value })
  return respond(context, `/api/channel?${query}`, () =>
    findChannel(createYouTube(context.env.YOUTUBE_API_KEY), context.env.CACHE, input),
  )
}
