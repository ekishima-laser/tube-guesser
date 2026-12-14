/** YouTubeのサムネイル。mqdefault は320×180、hqdefault は480×360、maxresdefault は1280×720 */
export type ThumbnailSize = 'mqdefault' | 'hqdefault' | 'maxresdefault'

export const thumbnailUrl = (videoId: string, size: ThumbnailSize = 'mqdefault') =>
  `https://i.ytimg.com/vi/${videoId}/${size}.jpg`
