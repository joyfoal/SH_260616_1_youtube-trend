'use client'

import { useState, useRef } from 'react'
import Image from 'next/image'
import {
  Search, Loader2, Brain, Eye, ThumbsUp, MessageCircle,
  Calendar, AlertCircle, Sparkles, Clock,
} from 'lucide-react'

interface VideoInfo {
  id: string
  snippet: {
    title: string
    channelTitle: string
    thumbnails: { high?: { url: string }; medium?: { url: string } }
    publishedAt: string
    description: string
    tags?: string[]
  }
  statistics: {
    viewCount: string
    likeCount: string
    commentCount: string
  }
  contentDetails: { duration: string }
}

function extractVideoId(input: string): string | null {
  const s = input.trim()
  const short = s.match(/youtu\.be\/([a-zA-Z0-9_-]{11})/)
  if (short) return short[1]
  const watch = s.match(/[?&]v=([a-zA-Z0-9_-]{11})/)
  if (watch) return watch[1]
  const shorts = s.match(/\/shorts\/([a-zA-Z0-9_-]{11})/)
  if (shorts) return shorts[1]
  const embed = s.match(/\/embed\/([a-zA-Z0-9_-]{11})/)
  if (embed) return embed[1]
  if (/^[a-zA-Z0-9_-]{11}$/.test(s)) return s
  return null
}

function formatDuration(iso: string): string {
  const m = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/)
  if (!m) return '0:00'
  const h = parseInt(m[1] ?? '0')
  const min = parseInt(m[2] ?? '0')
  const sec = parseInt(m[3] ?? '0')
  if (h > 0) return `${h}:${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`
  return `${min}:${String(sec).padStart(2, '0')}`
}

interface Props {
  youtubeKey: string
  openaiKey: string
}

export default function DeepAnalysisPanel({ youtubeKey, openaiKey }: Props) {
  const [urlInput, setUrlInput] = useState('')
  const [fetching, setFetching] = useState(false)
  const [analyzing, setAnalyzing] = useState(false)
  const [error, setError] = useState('')
  const [videoInfo, setVideoInfo] = useState<VideoInfo | null>(null)
  const [comments, setComments] = useState<string[]>([])
  const [analysis, setAnalysis] = useState('')
  const abortRef = useRef<AbortController | null>(null)

  const fetchVideoInfo = async () => {
    const videoId = extractVideoId(urlInput)
    if (!videoId) {
      setError('유효한 YouTube URL 또는 영상 ID를 입력해주세요.')
      return
    }
    setFetching(true)
    setError('')
    setVideoInfo(null)
    setComments([])
    setAnalysis('')
    try {
      const res = await fetch(`/api/deep-analysis?videoId=${videoId}`, {
        headers: { 'X-YouTube-Api-Key': youtubeKey, 'X-OpenAI-Api-Key': openaiKey },
      })
      const data = await res.json()
      if (data.error) throw new Error(data.error)
      setVideoInfo(data.video)
      setComments(data.comments ?? [])
    } catch (e) {
      setError(e instanceof Error ? e.message : '영상 정보를 가져오지 못했습니다.')
    } finally {
      setFetching(false)
    }
  }

  const startAnalysis = async () => {
    if (!videoInfo) return
    if (!openaiKey) {
      setError('AI 분석을 위해 OpenAI API 키가 필요합니다. 설정에서 입력해주세요.')
      return
    }
    setAnalyzing(true)
    setAnalysis('')
    setError('')
    abortRef.current = new AbortController()
    try {
      const res = await fetch('/api/deep-analysis', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-YouTube-Api-Key': youtubeKey,
          'X-OpenAI-Api-Key': openaiKey,
        },
        body: JSON.stringify({ video: videoInfo, comments }),
        signal: abortRef.current.signal,
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err.error ?? `HTTP ${res.status}`)
      }
      const reader = res.body?.getReader()
      const decoder = new TextDecoder()
      if (!reader) throw new Error('Stream not available')
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        setAnalysis((prev) => prev + decoder.decode(value, { stream: true }))
      }
    } catch (e) {
      if ((e as Error).name !== 'AbortError') {
        setError(e instanceof Error ? e.message : '분석 중 오류가 발생했습니다.')
      }
    } finally {
      setAnalyzing(false)
    }
  }

  const stopAnalysis = () => {
    abortRef.current?.abort()
    setAnalyzing(false)
  }

  const thumbUrl = videoInfo?.snippet.thumbnails.high?.url ?? videoInfo?.snippet.thumbnails.medium?.url ?? ''

  return (
    <div className="space-y-4 max-w-3xl">
      {/* URL Input */}
      <div className="p-4 rounded-xl bg-zinc-800/50 border border-zinc-700">
        <div className="flex items-center gap-2 mb-2">
          <Brain className="w-5 h-5 text-purple-400" />
          <h2 className="text-sm font-semibold text-zinc-200">YouTube 영상 집중 분석</h2>
        </div>
        <p className="text-xs text-zinc-500 mb-3">
          분석할 YouTube 영상의 URL 또는 영상 ID를 입력하세요. 영상 정보와 상위 댓글을 수집해 AI가 심층 분석합니다.
        </p>
        <div className="flex gap-2">
          <input
            type="text"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && !fetching && urlInput.trim() && fetchVideoInfo()}
            placeholder="https://www.youtube.com/watch?v=..."
            className="flex-1 px-3 py-2 bg-zinc-900 border border-zinc-600 rounded-lg text-sm text-zinc-100 placeholder-zinc-600 focus:outline-none focus:border-purple-500"
          />
          <button
            onClick={fetchVideoInfo}
            disabled={fetching || !urlInput.trim()}
            className="px-4 py-2 bg-purple-600 hover:bg-purple-500 disabled:opacity-40 text-white rounded-lg text-sm font-medium transition-colors flex items-center gap-1.5 whitespace-nowrap"
          >
            {fetching ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
            영상 조회
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-red-900/30 border border-red-800 text-red-300 text-sm flex gap-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
          {error}
        </div>
      )}

      {/* Video Preview */}
      {videoInfo && (
        <div className="p-4 rounded-xl bg-zinc-800/50 border border-zinc-700 space-y-3">
          <div className="flex gap-3">
            <div className="relative w-40 h-[90px] flex-shrink-0 rounded-lg overflow-hidden bg-zinc-700">
              {thumbUrl ? (
                <Image src={thumbUrl} alt={videoInfo.snippet.title} fill className="object-cover" sizes="160px" />
              ) : (
                <div className="w-full h-full flex items-center justify-center">
                  <Eye className="w-8 h-8 text-zinc-500" />
                </div>
              )}
              <div className="absolute bottom-1 right-1 bg-black/80 text-white text-xs px-1 rounded font-mono">
                {formatDuration(videoInfo.contentDetails.duration)}
              </div>
            </div>
            <div className="flex-1 min-w-0">
              <a
                href={`https://www.youtube.com/watch?v=${videoInfo.id}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-sm font-medium text-zinc-100 hover:text-white line-clamp-2 leading-snug block mb-1"
              >
                {videoInfo.snippet.title}
              </a>
              <p className="text-xs text-zinc-400 mb-2">{videoInfo.snippet.channelTitle}</p>
              <div className="flex flex-wrap gap-3 text-xs text-zinc-500">
                <span className="flex items-center gap-1">
                  <Eye className="w-3 h-3" />
                  {parseInt(videoInfo.statistics.viewCount).toLocaleString()}
                </span>
                <span className="flex items-center gap-1">
                  <ThumbsUp className="w-3 h-3" />
                  {parseInt(videoInfo.statistics.likeCount).toLocaleString()}
                </span>
                <span className="flex items-center gap-1">
                  <MessageCircle className="w-3 h-3" />
                  {parseInt(videoInfo.statistics.commentCount).toLocaleString()}
                </span>
                <span className="flex items-center gap-1">
                  <Calendar className="w-3 h-3" />
                  {videoInfo.snippet.publishedAt.slice(0, 10)}
                </span>
              </div>
              <p className="text-xs text-zinc-600 mt-1.5">
                <Clock className="w-3 h-3 inline mr-0.5" />
                댓글 {comments.length}개 수집됨
              </p>
            </div>
          </div>

          <div className="flex gap-2">
            <button
              onClick={analyzing ? stopAnalysis : startAnalysis}
              disabled={!openaiKey && !analyzing}
              className={`flex-1 py-2 rounded-lg text-sm font-medium transition-colors flex items-center justify-center gap-1.5 ${
                analyzing
                  ? 'bg-red-600/20 hover:bg-red-600/30 text-red-300 border border-red-700/50'
                  : 'bg-purple-600 hover:bg-purple-500 text-white'
              } disabled:opacity-40`}
            >
              {analyzing ? (
                <><Loader2 className="w-4 h-4 animate-spin" />분석 중지</>
              ) : (
                <><Sparkles className="w-4 h-4" />AI 집중 분석 시작</>
              )}
            </button>
          </div>
          {!openaiKey && (
            <p className="text-xs text-amber-600/80">
              OpenAI API 키가 없습니다. 설정(⚙)에서 입력 후 사용하세요.
            </p>
          )}
        </div>
      )}

      {/* Analysis Result */}
      {(analysis || analyzing) && (
        <div className="p-4 rounded-xl bg-zinc-900/80 border border-zinc-700">
          <div className="flex items-center gap-2 mb-3">
            <Sparkles className="w-4 h-4 text-purple-400" />
            <h3 className="text-sm font-semibold text-zinc-200">AI 분석 결과</h3>
            {analyzing && <Loader2 className="w-3.5 h-3.5 animate-spin text-purple-400 ml-auto" />}
          </div>
          <div className="text-sm text-zinc-300 whitespace-pre-wrap leading-relaxed">
            {analysis}
            {analyzing && (
              <span className="inline-block w-1.5 h-4 bg-purple-400 animate-pulse ml-0.5 align-middle" />
            )}
          </div>
        </div>
      )}
    </div>
  )
}
