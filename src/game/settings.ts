import type { VideoType } from '../../shared/types.ts'

export type Bias = 'even' | 'recent' | 'old'

export type Settings = {
  types: VideoType[]
  bias: Bias
  includeFirst: boolean
  excludeDated: boolean
}

export const DEFAULT_SETTINGS: Settings = {
  types: ['video', 'short', 'live'],
  bias: 'even',
  includeFirst: false,
  excludeDated: false,
}
