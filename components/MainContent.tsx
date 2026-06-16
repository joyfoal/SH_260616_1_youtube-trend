'use client'

import { useState, useEffect, useCallback, useMemo, useTransition } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useApiKeys } from '@/components/ApiKeyProvider'
import VideoCard from '@/components/VideoCard'
import PlaylistCard from '@/components/PlaylistCard'
import VideoDetailModal from '@/components/VideoDetailModal'
import KeywordPanel from '@/components/KeywordPanel'
import AISummaryPanel from '@/components/AISummaryPanel'
import DeepAnalysisPanel from '@/components/DeepAnalysisPanel'
import StatsPanel from '@/components/StatsPanel'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { videosToCSV } from '@/lib/keywords'
import type { PlaylistItem } from '@/app/api/playlists/route'
import {
  TrendingUp, Hash, Sparkles, Download, Search, X, Loader2,
  Video, Clapperboard, Eye, Clock, BarChart2, Calendar,
  ThumbsUp, MessageCircle, ListVideo, Star, Zap, Timer,
} from 'lucide-react'

export interface VideoItem {
  id: string
  title: string
  description: string
  channelTitle: string
  channelId: string
  thumbnailUrl: string
  publishedAt: string
  viewCount: string
  likeCount: string
  commentCount: string
  duration: string
  categoryId: string
  isShort: boolean
}

function parseDurationSeconds(iso: string): number {
  const m = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/)
  if (!m) return 0
  return (parseInt(m[1] ?? '0') * 3600) + (parseInt(m[2] ?? '0') * 60) + parseInt(m[3] ?? '0')
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapVideo(raw: any): VideoItem {
  const duration = raw.contentDetails?.duration ?? ''
  const secs = parseDurationSeconds(duration)
  return {
    id: raw.id,
    title: raw.snippet.title,
    description: raw.snippet.description ?? '',
    channelTitle: raw.snippet.channelTitle,
    channelId: raw.snippet.channelId,
    thumbnailUrl: raw.snippet.thumbnails?.high?.url ?? raw.snippet.thumbnails?.medium?.url ?? '',
    publishedAt: raw.snippet.publishedAt,
    viewCount: raw.statistics?.viewCount ?? '0',
    likeCount: raw.statistics?.likeCount ?? '0',
    commentCount: raw.statistics?.commentCount ?? '0',
    duration,
    categoryId: raw.snippet.categoryId ?? '',
    isShort: secs > 0 && secs <= 60,
  }
}

type ContentFilter = 'all' | 'video' | 'shorts'
type DurationFilter = 'all' | 'short' | 'medium' | 'long'
type SortBy = 'views' | 'likes' | 'comments' | 'engagement' | 'duration' | 'short-duration' | 'newest' | 'rating'

const SORT_OPTIONS: { key: SortBy; label: string; icon: React.ReactNode }[] = [
  { key: 'views', label: '조회수순', icon: <Eye className="w-3 h-3" /> },
  { key: 'likes', label: '좋아요순', icon: <ThumbsUp className="w-3 h-3" /> },
  { key: 'comments', label: '댓글순', icon: <MessageCircle className="w-3 h-3" /> },
  { key: 'engagement', label: '참여율순', icon: <BarChart2 className="w-3 h-3" /> },
  { key: 'duration', label: '긴영상순', icon: <Clock className="w-3 h-3" /> },
  { key: 'short-duration', label: '짧은영상순', icon: <Zap className="w-3 h-3" /> },
  { key: 'newest', label: '최신순', icon: <Calendar className="w-3 h-3" /> },
  { key: 'rating', label: '평점순', icon: <Star className="w-3 h-3" /> },
]

const DURATION_FILTERS: { key: DurationFilter; label: string }[] = [
  { key: 'all', label: '전체 길이' },
  { key: 'short', label: '4분 미만' },
  { key: 'medium', label: '4~20분' },
  { key: 'long', label: '20분 이상' },
]

export default function MainContent() {
  const { youtubeKey, openaiKey } = useApiKeys()
  const router = useRouter()
  const searchParams = useSearchParams()
  const [, startTransition] = useTransition()

  const country = searchParams.get('country') ?? 'KR'
  const categoryId = searchParams.get('categoryId') ?? '0'
  const maxResults = Math.min(parseInt(searchParams.get('maxResults') ?? '200', 10), 200)
  const contentType = searchParams.get('contentType') ?? 'video'

  const [query, setQuery] = useState(searchParams.get('q') ?? '')
  const [videos, setVideos] = useState<VideoItem[]>([])
  const [playlists, setPlaylists] = useState<PlaylistItem[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [selectedVideo, setSelectedVideo] = useState<VideoItem | null>(null)

  const [contentFilter, setContentFilter] = useState<ContentFilter>('all')
  const [durationFilter, setDurationFilter] = useState<DurationFilter>('all')
  const [sortBy, setSortBy] = useState<SortBy>('views')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')

  const headers = useMemo(
    () => ({ 'X-YouTube-Api-Key': youtubeKey, 'X-OpenAI-Api-Key': openaiKey }),
    [youtubeKey, openaiKey]
  )

  const fetchData = useCallback(async (q: string) => {
    if (!youtubeKey) return
    if (contentType === 'deep-analysis') return
    if (contentType === 'stats') return

    setLoading(true)
    setError('')
    setVideos([])
    setPlaylists([])

    try {
      if (contentType === 'playlist') {
        const p = new URLSearchParams({ country, maxResults: String(maxResults) })
        if (q) p.set('q', q)
        if (categoryId !== '0') p.set('categoryId', categoryId)
        if (dateFrom) p.set('publishedAfter', `${dateFrom}T00:00:00Z`)
        if (dateTo) p.set('publishedBefore', `${dateTo}T23:59:59Z`)
        const res = await fetch(`/api/playlists?${p}`, { headers })
        const data = await res.json()
        if (data.error) throw new Error(data.error)
        setPlaylists(data.playlists ?? [])
        return
      }

      const activeQuery = q.trim()
      let url: string
      if (activeQuery) {
        const p = new URLSearchParams({ q: activeQuery, country, maxResults: String(maxResults) })
        if (dateFrom) p.set('publishedAfter', `${dateFrom}T00:00:00Z`)
        if (dateTo) p.set('publishedBefore', `${dateTo}T23:59:59Z`)
        url = `/api/search?${p}`
      } else {
        url = `/api/trending?country=${country}&categoryId=${categoryId}&maxResults=${maxResults}`
      }

      const res = await fetch(url, { headers })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const data = await res.json()
      if (data.error) throw new Error(data.error)
      setVideos((data.videos ?? []).map(mapVideo))
    } catch (e) {
      setError(e instanceof Error ? e.message : '불러오기 실패')
    } finally {
      setLoading(false)
    }
  }, [youtubeKey, country, categoryId, maxResults, contentType, dateFrom, dateTo, headers])

  useEffect(() => {
    const q = searchParams.get('q') ?? ''
    setQuery(q)
    fetchData(q)
  }, [searchParams, fetchData])

  const submitSearch = (q: string) => {
    const params = new URLSearchParams(searchParams.toString())
    if (q.trim()) params.set('q', q.trim()); else params.delete('q')
    startTransition(() => router.push(`/?${params}`))
  }

  const filteredVideos = useMemo(() => {
    let list = [...videos]

    if (contentFilter === 'shorts') list = list.filter((v) => v.isShort)
    else if (contentFilter === 'video') list = list.filter((v) => !v.isShort)

    if (durationFilter === 'short') list = list.filter((v) => parseDurationSeconds(v.duration) < 240)
    else if (durationFilter === 'medium') list = list.filter((v) => {
      const s = parseDurationSeconds(v.duration)
      return s >= 240 && s <= 1200
    })
    else if (durationFilter === 'long') list = list.filter((v) => parseDurationSeconds(v.duration) > 1200)

    if (dateFrom) list = list.filter((v) => v.publishedAt >= `${dateFrom}T00:00:00Z`)
    if (dateTo) list = list.filter((v) => v.publishedAt <= `${dateTo}T23:59:59Z`)

    if (sortBy === 'likes') list.sort((a, b) => parseInt(b.likeCount) - parseInt(a.likeCount))
    else if (sortBy === 'comments') list.sort((a, b) => parseInt(b.commentCount) - parseInt(a.commentCount))
    else if (sortBy === 'engagement') {
      const rate = (v: VideoItem) => (parseInt(v.likeCount) + parseInt(v.commentCount)) / (parseInt(v.viewCount) || 1)
      list.sort((a, b) => rate(b) - rate(a))
    } else if (sortBy === 'duration') {
      list.sort((a, b) => parseDurationSeconds(b.duration) - parseDurationSeconds(a.duration))
    } else if (sortBy === 'short-duration') {
      list.sort((a, b) => parseDurationSeconds(a.duration) - parseDurationSeconds(b.duration))
    } else if (sortBy === 'newest') {
      list.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
    } else if (sortBy === 'rating') {
      const score = (v: VideoItem) => parseInt(v.likeCount) / (parseInt(v.viewCount) || 1)
      list.sort((a, b) => score(b) - score(a))
    }

    return list
  }, [videos, contentFilter, durationFilter, sortBy, dateFrom, dateTo])

  const shortsCount = useMemo(() => videos.filter((v) => v.isShort).length, [videos])
  const videoCount = useMemo(() => videos.filter((v) => !v.isShort).length, [videos])

  const downloadCSV = () => {
    const csv = videosToCSV(filteredVideos)
    const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `youtube_trend_${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
  }

  const isVideoMode = contentType === 'video'
  const isPlaylistMode = contentType === 'playlist'
  const isDeepAnalysisMode = contentType === 'deep-analysis'
  const isStatsMode = contentType === 'stats'

  if (isDeepAnalysisMode) {
    return <DeepAnalysisPanel youtubeKey={youtubeKey} openaiKey={openaiKey} />
  }

  if (isStatsMode) {
    return <StatsPanel country={country} categoryId={categoryId} />
  }

  return (
    <>
      {/* Search + Date + CSV */}
      <div className="flex flex-col gap-2 mb-4">
        <div className="flex gap-2">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && submitSearch(query)}
              placeholder={isPlaylistMode ? '재생목록 검색 (Enter)' : '검색어로 영상 찾기 (Enter)'}
              className="w-full pl-9 pr-8 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-sm text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-zinc-500"
            />
            {query && (
              <button onClick={() => { setQuery(''); submitSearch('') }}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300">
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <button onClick={() => submitSearch(query)}
            className="px-4 py-2 bg-red-600 hover:bg-red-500 text-white rounded-lg text-sm font-medium transition-colors flex items-center gap-1.5">
            <Search className="w-4 h-4" />검색
          </button>
          {isVideoMode && (
            <button onClick={downloadCSV} disabled={filteredVideos.length === 0}
              className="px-3 py-2 bg-zinc-800 hover:bg-zinc-700 disabled:opacity-40 border border-zinc-700 text-zinc-300 rounded-lg text-sm transition-colors flex items-center gap-1.5">
              <Download className="w-4 h-4" />CSV
            </button>
          )}
        </div>

        {/* Date range — shown for both video and playlist modes */}
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <Calendar className="w-4 h-4 text-zinc-500" />
          <span className="text-zinc-500 text-xs">기간</span>
          <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)}
            className="px-2 py-1 bg-zinc-800 border border-zinc-700 rounded-lg text-xs text-zinc-300 focus:outline-none focus:border-zinc-500" />
          <span className="text-zinc-600">~</span>
          <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)}
            className="px-2 py-1 bg-zinc-800 border border-zinc-700 rounded-lg text-xs text-zinc-300 focus:outline-none focus:border-zinc-500" />
          {(dateFrom || dateTo) && (
            <button onClick={() => { setDateFrom(''); setDateTo('') }}
              className="text-xs text-zinc-500 hover:text-zinc-300 flex items-center gap-0.5">
              <X className="w-3 h-3" />초기화
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="mb-4 p-3 rounded-lg bg-red-900/30 border border-red-800 text-red-300 text-sm">{error}</div>
      )}

      {/* ── PLAYLIST MODE ── */}
      {isPlaylistMode && (
        <div>
          {loading ? (
            <div className="flex items-center justify-center py-20 gap-2 text-zinc-500">
              <Loader2 className="w-5 h-5 animate-spin" /><span className="text-sm">불러오는 중...</span>
            </div>
          ) : playlists.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-20 text-zinc-500">
              <ListVideo className="w-10 h-10" />
              <p className="text-sm">재생목록이 없습니다.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-1">
              {playlists.map((pl, idx) => (
                <PlaylistCard key={pl.id} playlist={pl} rank={idx + 1} />
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── VIDEO MODE ── */}
      {isVideoMode && (
        <Tabs defaultValue="trending">
          <div className="flex flex-col sm:flex-row sm:items-start gap-3 mb-4">
            <TabsList className="bg-zinc-800/50 border border-zinc-700 flex-shrink-0">
              <TabsTrigger value="trending" className="data-[state=active]:bg-zinc-700 text-zinc-400 data-[state=active]:text-white gap-1.5">
                <TrendingUp className="w-3.5 h-3.5" />급상승
              </TabsTrigger>
              <TabsTrigger value="keywords" className="data-[state=active]:bg-zinc-700 text-zinc-400 data-[state=active]:text-white gap-1.5">
                <Hash className="w-3.5 h-3.5" />키워드 분석
              </TabsTrigger>
              <TabsTrigger value="ai" className="data-[state=active]:bg-zinc-700 text-zinc-400 data-[state=active]:text-white gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />AI 요약
              </TabsTrigger>
            </TabsList>

            <div className="flex flex-col gap-2">
              {/* Row 1: content type + duration filter */}
              <div className="flex flex-wrap gap-2">
                <div className="flex rounded-lg overflow-hidden border border-zinc-700 text-xs">
                  {([
                    { key: 'all' as ContentFilter, label: '전체', icon: <BarChart2 className="w-3 h-3" /> },
                    { key: 'video' as ContentFilter, label: `동영상 ${videoCount}`, icon: <Video className="w-3 h-3" /> },
                    { key: 'shorts' as ContentFilter, label: `쇼츠 ${shortsCount}`, icon: <Clapperboard className="w-3 h-3" /> },
                  ]).map((t) => (
                    <button key={t.key} onClick={() => setContentFilter(t.key)}
                      className={`flex items-center gap-1 px-2.5 py-1.5 transition-colors ${
                        contentFilter === t.key ? 'bg-zinc-700 text-white' : 'bg-zinc-800 text-zinc-400 hover:text-zinc-200'
                      }`}>
                      {t.icon}{t.label}
                    </button>
                  ))}
                </div>

                <div className="flex rounded-lg overflow-hidden border border-zinc-700 text-xs">
                  {DURATION_FILTERS.map((d) => (
                    <button key={d.key} onClick={() => setDurationFilter(d.key)}
                      className={`flex items-center gap-1 px-2.5 py-1.5 transition-colors ${
                        durationFilter === d.key ? 'bg-zinc-700 text-white' : 'bg-zinc-800 text-zinc-400 hover:text-zinc-200'
                      }`}>
                      {d.key !== 'all' && <Timer className="w-3 h-3" />}
                      {d.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Row 2: sort options */}
              <div className="flex flex-wrap gap-1">
                {SORT_OPTIONS.map((s) => (
                  <button key={s.key} onClick={() => setSortBy(s.key)}
                    className={`flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs transition-colors border ${
                      sortBy === s.key
                        ? 'bg-zinc-700 text-white border-zinc-600'
                        : 'bg-zinc-800 text-zinc-400 hover:text-zinc-200 border-zinc-700'
                    }`}>
                    {s.icon}{s.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <TabsContent value="trending">
            {loading ? (
              <div className="flex items-center justify-center py-20 gap-2 text-zinc-500">
                <Loader2 className="w-5 h-5 animate-spin" /><span className="text-sm">불러오는 중...</span>
              </div>
            ) : filteredVideos.length === 0 ? (
              <div className="flex flex-col items-center gap-2 py-20 text-zinc-500">
                <TrendingUp className="w-10 h-10" /><p className="text-sm">결과가 없습니다.</p>
              </div>
            ) : (
              <>
                <p className="text-xs text-zinc-600 mb-2">
                  총 {filteredVideos.length}개 (쇼츠 {shortsCount}개 / 동영상 {videoCount}개)
                  {videos.length > 0 && maxResults > videos.length && !query && (
                    <span className="ml-2 text-zinc-700">※ YouTube 급상승 API 최대 {videos.length}개</span>
                  )}
                </p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-1">
                  {filteredVideos.map((video, idx) => (
                    <VideoCard key={video.id} video={video} rank={idx + 1} onDetail={setSelectedVideo} />
                  ))}
                </div>
              </>
            )}
          </TabsContent>

          <TabsContent value="keywords">
            {filteredVideos.length === 0
              ? <p className="text-zinc-500 text-sm py-8 text-center">영상 데이터가 없습니다.</p>
              : <KeywordPanel videos={filteredVideos} />}
          </TabsContent>

          <TabsContent value="ai">
            <AISummaryPanel videos={filteredVideos} openaiKey={openaiKey} />
          </TabsContent>
        </Tabs>
      )}

      <VideoDetailModal video={selectedVideo} onClose={() => setSelectedVideo(null)} youtubeKey={youtubeKey} />
    </>
  )
}
