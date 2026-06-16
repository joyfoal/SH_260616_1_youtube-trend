import { NextRequest, NextResponse } from 'next/server'
import { fetchEducationVideos } from '@/lib/youtube'

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl
  const country = searchParams.get('country') ?? 'KR'
  const maxResults = Math.min(parseInt(searchParams.get('maxResults') ?? '30', 10), 50)

  try {
    const videos = await fetchEducationVideos(country, maxResults)
    return NextResponse.json({ videos })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
