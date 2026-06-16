import { NextRequest } from 'next/server'

export function getYoutubeKey(req: NextRequest): string {
  return req.headers.get('X-YouTube-Api-Key') ?? process.env.YOUTUBE_API_KEY ?? ''
}

export function getOpenAIKey(req: NextRequest): string {
  return req.headers.get('X-OpenAI-Api-Key') ?? process.env.OPENAI_API_KEY ?? ''
}
