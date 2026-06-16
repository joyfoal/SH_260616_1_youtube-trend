import { NextRequest, NextResponse } from 'next/server'
import { getYoutubeKey } from '@/lib/route-key'

const BASE_URL = 'https://www.googleapis.com/youtube/v3'

// Category IDs to cycle through when global trending returns fewer videos than requested
const SUPPLEMENT_CATEGORY_IDS = ['10', '24', '22', '17', '20', '25', '28', '23', '26', '27', '1', '2', '15', '19']

async function fetchMostPopular(
  key: string,
  country: string,
  categoryId: string | null,
  maxResults: number,
  seenIds: Set<string>
) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const results: any[] = []
  let pageToken = ''
  const maxPages = Math.ceil(maxResults / 50)

  for (let i = 0; i < maxPages; i++) {
    const needed = maxResults - results.length
    const url = new URL(`${BASE_URL}/videos`)
    url.searchParams.set('key', key)
    url.searchParams.set('part', 'snippet,statistics,contentDetails')
    url.searchParams.set('chart', 'mostPopular')
    url.searchParams.set('regionCode', country)
    if (categoryId) url.searchParams.set('videoCategoryId', categoryId)
    url.searchParams.set('maxResults', String(Math.min(needed, 50)))
    if (pageToken) url.searchParams.set('pageToken', pageToken)

    const res = await fetch(url.toString(), { next: { revalidate: 300 } })
    if (!res.ok) break
    const data = await res.json()

    for (const item of data.items ?? []) {
      if (!seenIds.has(item.id)) {
        seenIds.add(item.id)
        results.push(item)
      }
    }

    pageToken = data.nextPageToken ?? ''
    if (!pageToken || results.length >= maxResults) break
  }

  return results
}

export async function GET(req: NextRequest) {
  const key = getYoutubeKey(req)
  if (!key) return NextResponse.json({ error: 'YOUTUBE_API_KEY not set' }, { status: 500 })

  const { searchParams } = req.nextUrl
  const country = searchParams.get('country') ?? 'KR'
  const categoryId = searchParams.get('categoryId') ?? '0'
  const maxResults = Math.min(parseInt(searchParams.get('maxResults') ?? '500', 10), 500)

  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const videos: any[] = []
    const seenIds = new Set<string>()

    // Step 1: fetch global (or category-specific) trending
    const primary = await fetchMostPopular(
      key,
      country,
      categoryId !== '0' ? categoryId : null,
      maxResults,
      seenIds
    )
    videos.push(...primary)

    // Step 2: if still below maxResults and user wants "전체", supplement with per-category trending
    if (categoryId === '0' && videos.length < maxResults) {
      for (const catId of SUPPLEMENT_CATEGORY_IDS) {
        if (videos.length >= maxResults) break
        const needed = maxResults - videos.length
        const extra = await fetchMostPopular(key, country, catId, needed, seenIds)
        videos.push(...extra)
      }
    }

    return NextResponse.json({ videos })
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 })
  }
}
