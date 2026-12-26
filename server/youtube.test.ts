import { afterEach, expect, test, vi } from 'vitest'
import { createYouTube } from './youtube.ts'

afterEach(() => {
  vi.unstubAllGlobals()
})

test('動画の詳細を取得する。取得できなかった動画は含めない', async () => {
  const fetch = vi.fn(async (_url: string) =>
    Response.json({
      items: [
        {
          id: 'a',
          contentDetails: { duration: 'PT1H2M3S', contentRating: { ytRating: 'ytAgeRestricted' } },
          statistics: { viewCount: '12345' },
          status: { madeForKids: false },
        },
        {
          id: 'b',
          contentDetails: { duration: 'P1DT2S', regionRestriction: { blocked: ['JP'] } },
          statistics: { viewCount: '0' },
          status: { madeForKids: true },
        },
        {
          id: 'c',
          contentDetails: { duration: 'P0D' },
          statistics: { viewCount: '7' },
          status: { madeForKids: false },
        },
      ],
    }),
  )
  vi.stubGlobal('fetch', fetch)

  const details = await createYouTube('key', () => {}).listDetails(['a', 'b', 'c', 'd'])
  expect(Object.fromEntries(details)).toEqual({
    a: { viewCount: 12345, duration: 3723, ageRestricted: true, madeForKids: false },
    b: {
      viewCount: 0,
      duration: 86402,
      regionRestriction: { blocked: ['JP'] },
      ageRestricted: false,
      madeForKids: true,
    },
    c: { viewCount: 7, duration: 0, ageRestricted: false, madeForKids: false },
  })
  expect(new URL(fetch.mock.calls[0][0]).searchParams.get('id')).toBe('a,b,c,d')
})
