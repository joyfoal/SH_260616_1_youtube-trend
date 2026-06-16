import { NextRequest, NextResponse } from 'next/server'
import { getYoutubeKey, getOpenAIKey } from '@/lib/route-key'
import OpenAI from 'openai'

const BASE_URL = 'https://www.googleapis.com/youtube/v3'

export async function GET(req: NextRequest) {
  const youtubeKey = getYoutubeKey(req)
  if (!youtubeKey) return NextResponse.json({ error: 'YouTube API key not set' }, { status: 500 })

  const videoId = req.nextUrl.searchParams.get('videoId')
  if (!videoId) return NextResponse.json({ error: 'videoId required' }, { status: 400 })

  try {
    const vUrl = new URL(`${BASE_URL}/videos`)
    vUrl.searchParams.set('key', youtubeKey)
    vUrl.searchParams.set('part', 'snippet,statistics,contentDetails')
    vUrl.searchParams.set('id', videoId)
    const vRes = await fetch(vUrl.toString(), { cache: 'no-store' })
    if (!vRes.ok) throw new Error(`YouTube API error ${vRes.status}`)
    const vData = await vRes.json()
    if (!vData.items?.length) return NextResponse.json({ error: '영상을 찾을 수 없습니다.' }, { status: 404 })
    const video = vData.items[0]

    let comments: string[] = []
    try {
      const cUrl = new URL(`${BASE_URL}/commentThreads`)
      cUrl.searchParams.set('key', youtubeKey)
      cUrl.searchParams.set('part', 'snippet')
      cUrl.searchParams.set('videoId', videoId)
      cUrl.searchParams.set('maxResults', '50')
      cUrl.searchParams.set('order', 'relevance')
      const cRes = await fetch(cUrl.toString(), { cache: 'no-store' })
      if (cRes.ok) {
        const cData = await cRes.json()
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        comments = (cData.items ?? []).map((c: any) => c.snippet.topLevelComment.snippet.textDisplay as string)
      }
    } catch {
      // comments failure is non-fatal
    }

    return NextResponse.json({ video, comments })
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  const openaiKey = getOpenAIKey(req)
  if (!openaiKey) return NextResponse.json({ error: 'OpenAI API key not set' }, { status: 500 })

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { video, comments }: { video: any; comments: string[] } = await req.json()
  const snippet = video.snippet
  const stats = video.statistics
  const duration = video.contentDetails?.duration ?? ''

  const viewCount = parseInt(stats?.viewCount ?? '0')
  const likeCount = parseInt(stats?.likeCount ?? '0')
  const commentCount = parseInt(stats?.commentCount ?? '0')
  const engagementRate = viewCount > 0 ? (((likeCount + commentCount) / viewCount) * 100).toFixed(2) : '0'

  const prompt = `다음 YouTube 영상을 심층 분석해주세요.

## 영상 정보
- 제목: ${snippet.title}
- 채널: ${snippet.channelTitle}
- 설명 (첫 500자): ${(snippet.description ?? '').slice(0, 500)}
- 조회수: ${viewCount.toLocaleString()}회
- 좋아요: ${likeCount.toLocaleString()}개
- 댓글수: ${commentCount.toLocaleString()}개
- 참여율: ${engagementRate}%
- 업로드일: ${snippet.publishedAt?.slice(0, 10)}
- 재생시간(ISO): ${duration}
- 태그: ${(snippet.tags ?? []).slice(0, 20).join(', ')}

## 상위 댓글 ${comments.length}개
${comments.slice(0, 30).map((c: string, i: number) => `${i + 1}. ${c.replace(/<[^>]*>/g, '').slice(0, 150)}`).join('\n')}

위 데이터를 바탕으로 다음 항목을 **한국어**로 분석해주세요.

### 1. 📌 영상 핵심 요약
3~4문장으로 영상의 핵심 내용과 가치를 요약하세요.

### 2. 🔥 인기 요인 분석
이 영상이 인기를 끄는 이유를 3~5가지 구체적으로 분석하세요. (제목 매력도, 콘텐츠 차별화, 업로드 타이밍, 알고리즘 최적화 등)

### 3. 🎯 타겟 오디언스 프로파일
주요 시청자층을 분석하세요. (연령대 추정, 관심사, 시청 동기)

### 4. 💬 댓글 반응 분석
댓글 데이터를 바탕으로 시청자 반응을 분석하세요. (주요 감정, 반복 언급 주제, 특이 반응, 긍정/부정 경향)

### 5. 📊 성과 지표 평가
조회수, 좋아요, 참여율(${engagementRate}%)을 기준으로 콘텐츠 성과를 평가하세요.

### 6. 💡 크리에이터 인사이트
이 영상에서 다른 크리에이터가 배울 수 있는 전략적 인사이트 3~5가지를 제시하세요.

### 7. 🚀 후속 콘텐츠 제안
이 영상을 기반으로 만들 수 있는 후속/연관 콘텐츠 아이디어 3가지를 제안하세요.`

  const openai = new OpenAI({ apiKey: openaiKey })

  const stream = new ReadableStream({
    async start(controller) {
      const encoder = new TextEncoder()
      try {
        const completion = await openai.chat.completions.create({
          model: 'gpt-4o-mini',
          messages: [
            {
              role: 'system',
              content: 'You are a YouTube content analyst specializing in Korean YouTube trends and viewer psychology. Provide detailed, actionable insights in Korean.',
            },
            { role: 'user', content: prompt },
          ],
          stream: true,
          max_tokens: 2500,
        })
        for await (const chunk of completion) {
          const text = chunk.choices[0]?.delta?.content ?? ''
          if (text) controller.enqueue(encoder.encode(text))
        }
      } catch (e) {
        controller.error(e)
      } finally {
        controller.close()
      }
    },
  })

  return new Response(stream, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } })
}
