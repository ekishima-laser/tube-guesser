import { isBlocked } from '../../server/blocked.ts'
import { findChannel } from '../../server/channels.ts'
import { ServiceError } from '../../server/errors.ts'
import { errorResponse, respond, type Env } from '../../server/http.ts'
import { parseChannelInput } from '../../server/input.ts'
import { createYouTube } from '../../server/youtube.ts'

/** GET /api/channel?q=（@ハンドル・チャンネルURL・動画URL） */
export const onRequestGet: PagesFunction<Env> = (context) => {
  const input = parseChannelInput(new URL(context.request.url).searchParams.get('q') ?? '')
  if (input.kind === 'error') return errorResponse(input.value)

  const query = new URLSearchParams({ [input.kind]: input.value })
  return respond(context, `/api/channel?${query}`, async () => {
    const { env } = context
    const channel = await findChannel(createYouTube(env.YOUTUBE_API_KEY), env.CACHE, input)
    if (channel && isBlocked(env.BLOCKED_CHANNELS, channel.id)) {
      throw new ServiceError('blocked', `blocked channel ${channel.id}`)
    }
    return channel
  })
}
