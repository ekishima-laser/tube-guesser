import type { Plugin } from 'vite'
import type { ApiError } from '../shared/types.ts'
import { imagePath, loadDummy } from './data.ts'
import { dummyThumbnail } from './thumbnail.ts'

const THUMBNAILS = '/dummy/thumbnails/'

/** APIとサムネイルの代わりに、このフォルダーのダミーの情報を返す。ファイルは呼び出しのたびに読む */
export function dummyApi(): Plugin {
  return {
    name: 'dummy-api',
    apply: 'serve',
    configureServer({ middlewares, config: { logger } }) {
      const load = () => {
        try {
          return loadDummy()
        } catch (error) {
          logger.error(`ダミーの情報を読めません。${(error as Error).message}`)
          return null
        }
      }
      load() // 間違いがあれば起動時に知らせる

      middlewares.use((request, response, next) => {
        const { pathname } = new URL(request.url ?? '/', 'http://localhost')
        const isThumbnail = pathname.startsWith(THUMBNAILS)
        if (!isThumbnail && !pathname.startsWith('/api/')) return next()

        const send = (status: number, type: string, body: string) => {
          response.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store' })
          response.end(body)
        }
        const sendJson = (status: number, body: unknown) =>
          send(status, 'application/json', JSON.stringify(body))

        const data = load()
        if (!data) return sendJson(500, { error: 'upstream_error' } satisfies ApiError)
        const { images, ...channelVideos } = data

        if (isThumbnail) {
          const id = pathname.slice(THUMBNAILS.length)
          const image = images.get(id)
          if (image) {
            response.writeHead(302, { Location: imagePath(image), 'Cache-Control': 'no-store' })
            return response.end()
          }
          const video = data.videos.find((v) => v.id === id)
          return video
            ? send(200, 'image/svg+xml', dummyThumbnail(video))
            : send(404, 'text/plain', '')
        }
        if (pathname === '/api/channel') return sendJson(200, data.channel)
        if (pathname === '/api/videos') return sendJson(200, channelVideos)
        sendJson(404, { error: 'not_found' } satisfies ApiError)
      })
    },
  }
}
