import { NextRequest, NextResponse } from 'next/server'
import OpenAI from 'openai'
import { getOpenAIKey } from '@/lib/route-key'

export async function POST(req: NextRequest) {
  const apiKey = getOpenAIKey(req)
  if (!apiKey) {
    return NextResponse.json({ error: 'OpenAI API 키가 설정되지 않았습니다. 설정에서 키를 입력해주세요.' }, { status: 500 })
  }

  const body = await req.json()
  const { videos, mode } = body as {
    videos: Array<{
      rank: number
      title: string
      channelTitle: string
      viewCount: string
      likeCount: string
      commentCount: string
      categoryId: string
      description: string
    }>
    mode: 'trend' | 'category'
  }

  if (!videos?.length) {
    return NextResponse.json({ error: '영상 데이터가 없습니다.' }, { status: 400 })
  }

  const client = new OpenAI({ apiKey })

  const videoList = videos
    .slice(0, 30)
    .map(
      (v) =>
        `${v.rank}위. [${v.title}] - 채널: ${v.channelTitle} | 조회수: ${v.viewCount} | 좋아요: ${v.likeCount} | 댓글: ${v.commentCount}\n   설명: ${v.description?.slice(0, 150) ?? ''}`
    )
    .join('\n\n')

  const prompt =
    mode === 'category'
      ? `다음은 YouTube 급상승 동영상 목록입니다. 카테고리별로 묶어 트렌드 인사이트를 분석해주세요.

${videoList}

아래 형식으로 분석해주세요:
## 카테고리별 트렌드 인사이트
각 카테고리에서 자주 등장하는 키워드와 트렌드를 설명하세요.

## 오늘의 핵심 트렌드
상위 영상들을 관통하는 공통 주제나 트렌드 3가지를 설명하세요.

## 주목할 콘텐츠 패턴
제목, 포맷, 콘텐츠 유형에서 보이는 성공 패턴을 분석하세요.`
      : `다음은 YouTube 급상승 동영상 목록입니다. 트렌드를 분석해주세요.

${videoList}

아래 형식으로 분석해주세요:
## 왜 이 영상들이 뜨는가?
상위 10개 영상을 중심으로 각 영상의 급상승 이유를 간략히 설명하세요.

## 시청자 반응 분석
조회수 대비 좋아요/댓글 비율을 통해 시청자 반응 패턴을 분석하세요.

## 지금 이 나라에서 관심받는 것
이 데이터를 통해 읽을 수 있는 사회/문화적 관심사를 3가지로 요약하세요.`

  const stream = await client.chat.completions.create({
    model: 'gpt-4o-mini',
    messages: [{ role: 'user', content: prompt }],
    stream: true,
    max_tokens: 1500,
  })

  const encoder = new TextEncoder()
  const readable = new ReadableStream({
    async start(controller) {
      for await (const chunk of stream) {
        const text = chunk.choices[0]?.delta?.content ?? ''
        if (text) controller.enqueue(encoder.encode(text))
      }
      controller.close()
    },
  })

  return new NextResponse(readable, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  })
}
