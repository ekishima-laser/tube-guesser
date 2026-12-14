import type { VideoType } from '../../shared/types.ts'

export type Bias = 'even' | 'recent' | 'old'

/** 出題数。all は出題できる動画すべて */
export type QuestionCount = 5 | 10 | 20 | 'all'

export type Settings = {
  count: QuestionCount
  types: VideoType[]
  bias: Bias
  includeFirst: boolean
  excludeDated: boolean
}

export const DEFAULT_SETTINGS: Settings = {
  count: 5,
  types: ['video', 'short', 'live'],
  bias: 'even',
  includeFirst: false,
  excludeDated: false,
}
