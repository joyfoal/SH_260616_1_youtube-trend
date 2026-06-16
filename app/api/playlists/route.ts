import { NextRequest, NextResponse } from 'next/server'
import { getYoutubeKey } from '@/lib/route-key'
import { VIDEO_CATEGORY_LABELS } from '@/lib/constants'

const BASE_URL = 'https://www.googleapis.com/youtube/v3'

export interface PlaylistItem {
  id: string
  title: string
  description: string
  channelTitle: string
  channelId: string
  thumbnailUrl: string
  publishedAt: string
  videoCount: number
}

export async function GET(req: NextRequest) {
  const key = getYoutubeKey(req)
  if (!key) return NextResponse.json({ error: 'YouTube API key not set' }, { status: 500 })

  const { searchParams } = req.nextUrl
  const country = searchParams.get('country') ?? 'KR'
  const q = searchParams.get('q') ?? ''
  const categoryId = searchParams.get('categoryId') ?? '0'
  const publishedAfter = searchParams.get('publishedAfter') ?? ''
  const publishedBefore = searchParams.get('publishedBefore') ?? ''
  const maxResults = Math.min(parseInt(searchParams.get('maxResults') ?? '30', 10), 200)

  const categoryLabel = categoryId !== '0' ? (VIDEO_CATEGORY_LABELS[categoryId] ?? '') : ''
  const combinedQuery = [q, categoryLabel].filter(Boolean).join(' ')

  try {
    // Step 1: paginate search to collect up to maxResults playlist IDs
    const allIds: string[] = []
    let pageToken = ''
    const pages = Math.ceil(maxResults / 50)

    for (let i = 0; i < pages; i++) {
      const remaining = maxResults - allIds.length
      const searchUrl = new URL(`${BASE_URL}/search`)
      searchUrl.searchParams.set('key', key)
      searchUrl.searchParams.set('part', 'id')
      searchUrl.searchParams.set('type', 'playlist')
      searchUrl.searchParams.set('order', combinedQuery ? 'relevance' : 'viewCount')
      searchUrl.searchParams.set('regionCode', country)
      searchUrl.searchParams.set('maxResults', String(Math.min(remaining, 50)))
      if (combinedQuery) searchUrl.searchParams.set('q', combinedQuery)
      if (publishedAfter) searchUrl.searchParams.set('publishedAfter', publishedAfter)
      if (publishedBefore) searchUrl.searchParams.set('publishedBefore', publishedBefore)
      if (pageToken) searchUrl.searchParams.set('pageToken', pageToken)

      const sRes = await fetch(searchUrl.toString(), { next: { revalidate: 3600 } })
      if (!sRes.ok) {
        const err = await sRes.json().catch(() => ({}))
        throw new Error(err?.error?.message ?? `Search error ${sRes.status}`)
      }
      const sData = await sRes.json()
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const ids: string[] = (sData.items ?? []).map((i: any) => i.id.playlistId).filter(Boolean)
      allIds.push(...ids)
      pageToken = sData.nextPageToken ?? ''
      if (!pageToken) break
    }

    const uniqueIds = [...new Set(allIds)]
    if (uniqueIds.length === 0) return NextResponse.json({ playlists: [] })

    // Step 2: fetch playlist details in batches of 50
    const playlists: PlaylistItem[] = []
    for (let i = 0; i < uniqueIds.length; i += 50) {
      const batch = uniqueIds.slice(i, i + 50)
      const pUrl = new URL(`${BASE_URL}/playlists`)
      pUrl.searchParams.set('key', key)
      pUrl.searchParams.set('part', 'snippet,contentDetails')
      pUrl.searchParams.set('id', batch.join(','))

      const pRes = await fetch(pUrl.toString(), { next: { revalidate: 3600 } })
      if (!pRes.ok) throw new Error(`Playlists fetch error ${pRes.status}`)
      const pData = await pRes.json()

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const items: PlaylistItem[] = (pData.items ?? []).map((item: any): PlaylistItem => ({
        id: item.id,
        title: item.snippet.title,
        description: item.snippet.description ?? '',
        channelTitle: item.snippet.channelTitle,
        channelId: item.snippet.channelId,
        thumbnailUrl:
          item.snippet.thumbnails?.high?.url ??
          item.snippet.thumbnails?.medium?.url ??
          item.snippet.thumbnails?.default?.url ?? '',
        publishedAt: item.snippet.publishedAt,
        videoCount: item.contentDetails?.itemCount ?? 0,
      }))
      playlists.push(...items)
    }

    return NextResponse.json({ playlists })
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 })
  }
}
