import { NextRequest, NextResponse } from 'next/server'
import { getYoutubeKey } from '@/lib/route-key'

const BASE_URL = 'https://www.googleapis.com/youtube/v3'

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ videoId: string }> }
) {
  const key = getYoutubeKey(req)
  if (!key) return NextResponse.json({ error: 'YouTube API key not set' }, { status: 500 })

  const { videoId } = await params
  const { searchParams } = req.nextUrl
  const maxResults = Math.min(parseInt(searchParams.get('maxResults') ?? '50', 10), 100)
  const pageToken = searchParams.get('pageToken') ?? ''

  try {
    const url = new URL(`${BASE_URL}/commentThreads`)
    url.searchParams.set('key', key)
    url.searchParams.set('part', 'snippet,replies')
    url.searchParams.set('videoId', videoId)
    url.searchParams.set('maxResults', String(maxResults))
    url.searchParams.set('order', 'relevance')
    if (pageToken) url.searchParams.set('pageToken', pageToken)

    const res = await fetch(url.toString())
    if (!res.ok) {
      const err = await res.json().catch(() => ({}))
      throw new Error(err?.error?.message ?? `Comments API error ${res.status}`)
    }
    const data = await res.json()

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const comments = (data.items ?? []).map((item: any) => {
      const top = item.snippet.topLevelComment.snippet
      return {
        id: item.id,
        authorName: top.authorDisplayName,
        authorProfileUrl: top.authorProfileImageUrl,
        text: top.textDisplay,
        likeCount: top.likeCount,
        publishedAt: top.publishedAt,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        replies: (item.replies?.comments ?? []).map((r: any) => ({
          id: r.id,
          authorName: r.snippet.authorDisplayName,
          authorProfileUrl: r.snippet.authorProfileImageUrl,
          text: r.snippet.textDisplay,
          likeCount: r.snippet.likeCount,
          publishedAt: r.snippet.publishedAt,
        })),
      }
    })

    return NextResponse.json({
      comments,
      nextPageToken: data.nextPageToken ?? null,
      totalResults: data.pageInfo?.totalResults ?? 0,
    })
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 })
  }
}
