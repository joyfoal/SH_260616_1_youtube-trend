import { NextRequest, NextResponse } from 'next/server'
import { fetchCategories } from '@/lib/youtube'

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl
  const country = searchParams.get('country') ?? 'KR'

  try {
    const categories = await fetchCategories(country)
    return NextResponse.json({ categories })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
