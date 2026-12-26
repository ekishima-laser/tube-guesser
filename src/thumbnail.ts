/** YouTubeのサムネイル。mqdefault は320×180、hqdefault は480×360、maxresdefault は1280×720 */
export type ThumbnailSize = 'mqdefault' | 'hqdefault' | 'maxresdefault'

/** ダミーのチャンネルでは、dummy/plugin.ts が返す画像を使う */
export const thumbnailUrl = (videoId: string, size: ThumbnailSize = 'mqdefault') =>
  import.meta.env.MODE === 'dummy'
    ? `/dummy/thumbnails/${videoId}`
    : `https://i.ytimg.com/vi/${videoId}/${size}.jpg`
