'use client'

import { useState } from 'react'
import { VideoItem } from '@/components/MainContent'
import { formatCount } from '@/lib/youtube'
import { Sparkles, RefreshCw, BarChart2 } from 'lucide-react'
import { Button } from '@/components/ui/button'

interface Props {
  videos: VideoItem[]
  openaiKey: string
}

export default function AISummaryPanel({ videos, openaiKey }: Props) {
  const [summary, setSummary] = useState('')
  const [loading, setLoading] = useState(false)
  const [mode, setMode] = useState<'trend' | 'category'>('trend')
  const [error, setError] = useState('')

  const generate = async () => {
    setSummary('')
    setError('')
    setLoading(true)
    const payload = videos.slice(0, 30).map((v, i) => ({
      rank: i + 1,
      title: v.title,
      channelTitle: v.channelTitle,
      viewCount: formatCount(v.viewCount),
      likeCount: formatCount(v.likeCount),
      commentCount: formatCount(v.commentCount),
      categoryId: v.categoryId,
      description: v.description?.slice(0, 200) ?? '',
    }))
    try {
      const res = await fetch('/api/ai-summary', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-OpenAI-Api-Key': openaiKey },
        body: JSON.stringify({ videos: payload, mode }),
      })
      if (!res.ok) {
        const d = await res.json()
        throw new Error(d.error ?? '오류가 발생했습니다')
      }
      const reader = res.body?.getReader()
      const decoder = new TextDecoder()
      if (!reader) throw new Error('스트림을 읽을 수 없습니다')
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        setSummary((p) => p + decoder.decode(value))
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : '오류가 발생했습니다')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex gap-1 bg-zinc-800/50 p-1 rounded-lg">
          <button onClick={() => setMode('trend')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${mode === 'trend' ? 'bg-zinc-700 text-white' : 'text-zinc-400 hover:text-zinc-200'}`}>
            <Sparkles className="w-3.5 h-3.5" />트렌드 분석
          </button>
          <button onClick={() => setMode('category')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${mode === 'category' ? 'bg-zinc-700 text-white' : 'text-zinc-400 hover:text-zinc-200'}`}>
            <BarChart2 className="w-3.5 h-3.5" />카테고리 인사이트
          </button>
        </div>
        <Button onClick={generate} disabled={loading || videos.length === 0 || !openaiKey}
          size="sm" className="bg-red-600 hover:bg-red-500 text-white gap-1.5">
          {loading
            ? <><RefreshCw className="w-3.5 h-3.5 animate-spin" />생성 중...</>
            : <><Sparkles className="w-3.5 h-3.5" />AI 요약 생성</>}
        </Button>
        {!openaiKey && (
          <span className="text-xs text-yellow-500">설정에서 OpenAI API 키를 입력해야 사용할 수 있습니다.</span>
        )}
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-red-900/30 border border-red-800 text-red-300 text-sm">{error}</div>
      )}

      {!summary && !loading && !error && (
        <div className="flex flex-col items-center gap-2 py-16 text-zinc-600">
          <Sparkles className="w-8 h-8" />
          <p className="text-sm">버튼을 눌러 AI 요약을 생성하세요</p>
          <p className="text-xs">상위 {Math.min(30, videos.length)}개 영상을 분석합니다</p>
        </div>
      )}

      {(summary || loading) && (
        <div className="bg-zinc-800/50 rounded-xl p-5 border border-zinc-700">
          <div className="text-zinc-200 text-sm leading-relaxed whitespace-pre-wrap">
            {summary}
            {loading && <span className="inline-block w-1.5 h-4 bg-zinc-400 animate-pulse ml-0.5 align-middle" />}
          </div>
        </div>
      )}
    </div>
  )
}
