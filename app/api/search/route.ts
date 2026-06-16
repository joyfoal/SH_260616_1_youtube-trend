import { NextRequest, NextResponse } from 'next/server'
import { getYoutubeKey } from '@/lib/route-key'

const BASE_URL = 'https://www.googleapis.com/youtube/v3'

export async function GET(req: NextRequest) {
  const key = getYoutubeKey(req)
  if (!key) return NextResponse.json({ error: 'YouTube API key not set' }, { status: 500 })

  const { searchParams } = req.nextUrl
  const q = searchParams.get('q') ?? ''
  const country = searchParams.get('country') ?? 'KR'
  const maxResults = Math.min(parseInt(searchParams.get('maxResults') ?? '50', 10), 200)
  const publishedAfter = searchParams.get('publishedAfter') ?? ''
  const publishedBefore = searchParams.get('publishedBefore') ?? ''

  if (!q.trim()) return NextResponse.json({ videos: [] })

  try {
    // Step 1: paginate search to collect up to maxResults video IDs
    const allIds: string[] = []
    const seenIds = new Set<string>()
    let pageToken = ''
    const pages = Math.ceil(maxResults / 50)

    for (let i = 0; i < pages; i++) {
      const remaining = maxResults - allIds.length
      const searchUrl = new URL(`${BASE_URL}/search`)
      searchUrl.searchParams.set('key', key)
      searchUrl.searchParams.set('part', 'id')
      searchUrl.searchParams.set('type', 'video')
      searchUrl.searchParams.set('q', q)
      searchUrl.searchParams.set('order', 'viewCount')
      searchUrl.searchParams.set('regionCode', country)
      searchUrl.searchParams.set('maxResults', String(Math.min(remaining, 50)))
      if (publishedAfter) searchUrl.searchParams.set('publishedAfter', publishedAfter)
      if (publishedBefore) searchUrl.searchParams.set('publishedBefore', publishedBefore)
      if (pageToken) searchUrl.searchParams.set('pageToken', pageToken)

      const sRes = await fetch(searchUrl.toString(), { next: { revalidate: 3600 } })
      if (!sRes.ok) {
        const err = await sRes.json().catch(() => ({}))
        throw new Error(err?.error?.message ?? `Search API error ${sRes.status}`)
      }
      const sData = await sRes.json()
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      for (const item of sData.items ?? []) {
        const id = item.id?.videoId
        if (id && !seenIds.has(id)) {
          seenIds.add(id)
          allIds.push(id)
        }
      }
      pageToken = sData.nextPageToken ?? ''
      if (!pageToken) break
    }

    if (allIds.length === 0) return NextResponse.json({ videos: [] })

    // Step 2: fetch video details in batches of 50
    const videos: object[] = []
    for (let i = 0; i < allIds.length; i += 50) {
      const batch = allIds.slice(i, i + 50)
      const vUrl = new URL(`${BASE_URL}/videos`)
      vUrl.searchParams.set('key', key)
      vUrl.searchParams.set('part', 'snippet,statistics,contentDetails')
      vUrl.searchParams.set('id', batch.join(','))

      const vRes = await fetch(vUrl.toString(), { next: { revalidate: 3600 } })
      if (!vRes.ok) throw new Error('Video details fetch failed')
      const vData = await vRes.json()
      videos.push(...(vData.items ?? []))
    }

    return NextResponse.json({ videos })
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 })
  }
}
