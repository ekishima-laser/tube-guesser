import type { Video } from '../../shared/types.ts'
import { formatDuration } from '../format.ts'

/** サムネイルの左下に重ねる動画の長さ。詳細がないか、長さが0（配信中など）の動画では出さない */
export function Duration({ video }: { video: Video }) {
  const seconds = video.details?.duration
  return seconds ? <span className="duration">{formatDuration(seconds)}</span> : null
}
