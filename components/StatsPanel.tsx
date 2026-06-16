'use client'

import { useState, useMemo, useCallback } from 'react'
import { useApiKeys } from '@/components/ApiKeyProvider'
import {
  Search, Loader2, BarChart2, Clock, Calendar, Eye, ThumbsUp,
  MessageCircle, TrendingUp, Users, X, Video, Zap, AlertCircle,
} from 'lucide-react'

interface StatVideo {
  id: string
  title: string
  channelTitle: string
  publishedAt: string
  viewCount: number
  likeCount: number
  commentCount: number
  durationSecs: number
  isShort: boolean
}

function parseDuration(iso: string): number {
  const m = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/)
  if (!m) return 0
  return (parseInt(m[1] ?? '0') * 3600) + (parseInt(m[2] ?? '0') * 60) + parseInt(m[3] ?? '0')
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapToStatVideo(raw: any): StatVideo {
  const dur = parseDuration(raw.contentDetails?.duration ?? '')
  return {
    id: raw.id,
    title: raw.snippet.title,
    channelTitle: raw.snippet.channelTitle,
    publishedAt: raw.snippet.publishedAt,
    viewCount: parseInt(raw.statistics?.viewCount ?? '0'),
    likeCount: parseInt(raw.statistics?.likeCount ?? '0'),
    commentCount: parseInt(raw.statistics?.commentCount ?? '0'),
    durationSecs: dur,
    isShort: dur > 0 && dur <= 60,
  }
}

function fmt(n: number): string {
  if (n >= 100_000_000) return `${(n / 100_000_000).toFixed(1)}억`
  if (n >= 10_000) return `${(n / 10_000).toFixed(1)}만`
  return n.toLocaleString()
}

function fmtSecs(secs: number): string {
  if (secs < 60) return `${secs}초`
  const m = Math.floor(secs / 60)
  const s = secs % 60
  if (m < 60) return s > 0 ? `${m}분 ${s}초` : `${m}분`
  const h = Math.floor(m / 60)
  const rm = m % 60
  return rm > 0 ? `${h}시간 ${rm}분` : `${h}시간`
}

function StatBar({ label, value, max, color = 'bg-red-500', suffix = '' }: {
  label: string; value: number; max: number; color?: string; suffix?: string
}) {
  const pct = max > 0 ? Math.max((value / max) * 100, value > 0 ? 3 : 0) : 0
  return (
    <div className="flex items-center gap-2 text-xs">
      <div className="w-28 text-zinc-400 text-right truncate flex-shrink-0">{label}</div>
      <div className="flex-1 bg-zinc-800 rounded h-5 overflow-hidden">
        <div
          className={`${color} h-5 rounded flex items-center justify-end pr-1.5 min-w-0`}
          style={{ width: `${pct}%` }}
        >
          {pct > 22 && <span className="text-white font-medium truncate">{value}{suffix}</span>}
        </div>
      </div>
      {pct <= 22 && <span className="text-zinc-400 flex-shrink-0 w-8 text-right">{value}{suffix}</span>}
    </div>
  )
}

function StatCard({ icon, label, value, sub }: {
  icon: React.ReactNode; label: string; value: string; sub?: string
}) {
  return (
    <div className="p-3 bg-zinc-800/60 border border-zinc-700 rounded-xl">
      <div className="flex items-center gap-1.5 text-zinc-500 text-xs mb-1">{icon}{label}</div>
      <div className="text-lg font-bold text-zinc-100">{value}</div>
      {sub && <div className="text-xs text-zinc-500 mt-0.5">{sub}</div>}
    </div>
  )
}

function Section({ title, icon, children }: {
  title: string; icon: React.ReactNode; children: React.ReactNode
}) {
  return (
    <div className="p-4 bg-zinc-800/30 border border-zinc-700 rounded-xl space-y-2.5">
      <h3 className="text-sm font-semibold text-zinc-200 flex items-center gap-2">{icon}{title}</h3>
      {children}
    </div>
  )
}

const DAY_LABELS = ['일', '월', '화', '수', '목', '금', '토']

const LEN_BUCKETS_ORDER = ['쇼츠 (≤60초)', '단편 (1~4분)', '중편 (4~10분)', '장편 (10~30분)', '초장편 (30분+)'] as const
type LenKey = typeof LEN_BUCKETS_ORDER[number]

function lenKey(secs: number): LenKey {
  if (secs <= 60) return '쇼츠 (≤60초)'
  if (secs <= 240) return '단편 (1~4분)'
  if (secs <= 600) return '중편 (4~10분)'
  if (secs <= 1800) return '장편 (10~30분)'
  return '초장편 (30분+)'
}

const VIEW_BUCKETS_ORDER = ['1만 미만', '1만~10만', '10만~100만', '100만~1000만', '1000만+'] as const

function viewKey(vc: number) {
  if (vc < 10_000) return '1만 미만'
  if (vc < 100_000) return '1만~10만'
  if (vc < 1_000_000) return '10만~100만'
  if (vc < 10_000_000) return '100만~1000만'
  return '1000만+'
}

const HOUR_BUCKETS_ORDER = ['새벽 (0~6시)', '오전 (6~12시)', '오후 (12~18시)', '저녁 (18~24시)'] as const
type HourKey = typeof HOUR_BUCKETS_ORDER[number]

function hourKey(kstH: number): HourKey {
  if (kstH < 6) return '새벽 (0~6시)'
  if (kstH < 12) return '오전 (6~12시)'
  if (kstH < 18) return '오후 (12~18시)'
  return '저녁 (18~24시)'
}

interface Props {
  country: string
  categoryId: string
}

export default function StatsPanel({ country, categoryId }: Props) {
  const { youtubeKey } = useApiKeys()
  const [inputVal, setInputVal] = useState('')
  const [query, setQuery] = useState<string | null>(null)
  const [videos, setVideos] = useState<StatVideo[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const headers = useMemo(() => ({ 'X-YouTube-Api-Key': youtubeKey }), [youtubeKey])

  const fetchStats = useCallback(async (q: string) => {
    if (!youtubeKey) return
    setLoading(true)
    setError('')
    setVideos([])
    setQuery(q)
    try {
      let url: string
      if (q.trim()) {
        const p = new URLSearchParams({ q: q.trim(), country, maxResults: '200' })
        if (categoryId !== '0') p.set('categoryId', categoryId)
        url = `/api/search?${p}`
      } else {
        url = `/api/trending?country=${country}&categoryId=${categoryId}&maxResults=200`
      }
      const res = await fetch(url, { headers })
      const data = await res.json()
      if (data.error) throw new Error(data.error)
      setVideos((data.videos ?? []).map(mapToStatVideo))
    } catch (e) {
      setError(e instanceof Error ? e.message : '데이터를 불러오지 못했습니다.')
    } finally {
      setLoading(false)
    }
  }, [youtubeKey, country, categoryId, headers])

  const submit = (q: string) => fetchStats(q)

  // ── Statistics ──
  const stats = useMemo(() => {
    if (videos.length === 0) return null
    const n = videos.length

    const totalViews = videos.reduce((s, v) => s + v.viewCount, 0)
    const avgViews = Math.round(totalViews / n)
    const avgLikes = Math.round(videos.reduce((s, v) => s + v.likeCount, 0) / n)
    const avgComments = Math.round(videos.reduce((s, v) => s + v.commentCount, 0) / n)
    const avgEngagement = totalViews > 0
      ? videos.reduce((s, v) => s + (v.likeCount + v.commentCount) / (v.viewCount || 1), 0) / n * 100
      : 0
    const sorted = [...videos].sort((a, b) => b.viewCount - a.viewCount)
    const medViews = sorted[Math.floor(n / 2)]?.viewCount ?? 0
    const avgDurationSecs = Math.round(videos.reduce((s, v) => s + v.durationSecs, 0) / n)
    const shortsCount = videos.filter(v => v.isShort).length

    // Length distribution + avg views per bucket
    const lenCounts: Record<LenKey, number> = Object.fromEntries(LEN_BUCKETS_ORDER.map(k => [k, 0])) as Record<LenKey, number>
    const lenViewSum: Record<LenKey, number> = Object.fromEntries(LEN_BUCKETS_ORDER.map(k => [k, 0])) as Record<LenKey, number>
    for (const v of videos) {
      const k = lenKey(v.durationSecs)
      lenCounts[k]++
      lenViewSum[k] += v.viewCount
    }
    const lenAvgViews: Record<LenKey, number> = Object.fromEntries(
      LEN_BUCKETS_ORDER.map(k => [k, lenCounts[k] > 0 ? Math.round(lenViewSum[k] / lenCounts[k]) : 0])
    ) as Record<LenKey, number>
    const bestLenByViews = LEN_BUCKETS_ORDER
      .filter(k => lenCounts[k] > 0)
      .sort((a, b) => lenAvgViews[b] - lenAvgViews[a])[0] ?? '-'

    // View count distribution
    const viewCounts: Record<string, number> = Object.fromEntries(VIEW_BUCKETS_ORDER.map(k => [k, 0]))
    for (const v of videos) viewCounts[viewKey(v.viewCount)]++

    // Upload day (KST = UTC+9)
    const dayCounts = new Array(7).fill(0)
    for (const v of videos) {
      const kstDay = new Date(new Date(v.publishedAt).getTime() + 9 * 3600 * 1000).getUTCDay()
      dayCounts[kstDay]++
    }
    const bestDay = dayCounts.indexOf(Math.max(...dayCounts))

    // Upload hour (KST)
    const hourCounts: Record<HourKey, number> = Object.fromEntries(HOUR_BUCKETS_ORDER.map(k => [k, 0])) as Record<HourKey, number>
    const hourDetail = new Array(24).fill(0)
    for (const v of videos) {
      const kstH = (new Date(v.publishedAt).getUTCHours() + 9) % 24
      hourCounts[hourKey(kstH)]++
      hourDetail[kstH]++
    }
    const bestHour = ([...HOUR_BUCKETS_ORDER] as HourKey[]).sort((a, b) => hourCounts[b] - hourCounts[a])[0]

    // Top channels
    const channelMap = new Map<string, { count: number; totalViews: number }>()
    for (const v of videos) {
      const cur = channelMap.get(v.channelTitle) ?? { count: 0, totalViews: 0 }
      channelMap.set(v.channelTitle, { count: cur.count + 1, totalViews: cur.totalViews + v.viewCount })
    }
    const topChannels = [...channelMap.entries()]
      .sort((a, b) => b[1].count - a[1].count || b[1].totalViews - a[1].totalViews)
      .slice(0, 10)

    // Top by engagement rate
    const topByEngagement = [...videos]
      .filter(v => v.viewCount > 1000)
      .sort((a, b) => (b.likeCount + b.commentCount) / b.viewCount - (a.likeCount + a.commentCount) / a.viewCount)
      .slice(0, 5)

    return {
      n, avgViews, avgLikes, avgComments, avgEngagement, medViews,
      avgDurationSecs, shortsCount,
      lenCounts, lenAvgViews, bestLenByViews,
      viewCounts, dayCounts, bestDay,
      hourCounts, hourDetail, bestHour,
      topChannels, topByEngagement,
    }
  }, [videos])

  return (
    <div className="space-y-4">
      {/* Search */}
      <div className="p-4 rounded-xl bg-zinc-800/50 border border-zinc-700">
        <div className="flex items-center gap-2 mb-2">
          <BarChart2 className="w-5 h-5 text-blue-400" />
          <h2 className="text-sm font-semibold text-zinc-200">동영상 통계 분석</h2>
        </div>
        <p className="text-xs text-zinc-500 mb-3">
          검색어를 입력하면 해당 키워드의 인기 영상 통계를 분석합니다. 빈 칸이면 급상승 동영상 기준으로 분석합니다.
        </p>
        <div className="flex gap-2">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
            <input
              type="text"
              value={inputVal}
              onChange={(e) => setInputVal(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && !loading && submit(inputVal)}
              placeholder="검색어 입력 (Enter) — 빈 칸이면 급상승 기준"
              className="w-full pl-9 pr-8 py-2 bg-zinc-900 border border-zinc-600 rounded-lg text-sm text-zinc-100 placeholder-zinc-600 focus:outline-none focus:border-blue-500"
            />
            {inputVal && (
              <button onClick={() => setInputVal('')} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300">
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <button
            onClick={() => submit(inputVal)}
            disabled={loading}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-white rounded-lg text-sm font-medium transition-colors flex items-center gap-1.5 whitespace-nowrap"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
            분석
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-red-900/30 border border-red-800 text-red-300 text-sm flex gap-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />{error}
        </div>
      )}

      {loading && (
        <div className="flex items-center justify-center py-20 gap-2 text-zinc-500">
          <Loader2 className="w-5 h-5 animate-spin" /><span className="text-sm">데이터 수집 중...</span>
        </div>
      )}

      {!loading && query !== null && !stats && !error && (
        <div className="flex flex-col items-center gap-2 py-20 text-zinc-500">
          <BarChart2 className="w-10 h-10" />
          <p className="text-sm">결과가 없습니다.</p>
        </div>
      )}

      {!loading && stats && (
        <>
          <div className="text-xs text-zinc-500">
            {query?.trim() ? `"${query}" 검색 결과` : '급상승 동영상 기준'} — {stats.n}개 영상 분석
          </div>

          {/* Summary Cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
            <StatCard icon={<Eye className="w-3 h-3" />} label="평균 조회수" value={fmt(stats.avgViews)} sub={`중앙값 ${fmt(stats.medViews)}`} />
            <StatCard icon={<ThumbsUp className="w-3 h-3" />} label="평균 좋아요" value={fmt(stats.avgLikes)} sub={`참여율 ${stats.avgEngagement.toFixed(2)}%`} />
            <StatCard icon={<MessageCircle className="w-3 h-3" />} label="평균 댓글" value={fmt(stats.avgComments)} />
            <StatCard
              icon={<Clock className="w-3 h-3" />}
              label="평균 영상 길이"
              value={fmtSecs(stats.avgDurationSecs)}
              sub={`쇼츠 ${stats.shortsCount}개 / 일반 ${stats.n - stats.shortsCount}개`}
            />
          </div>

          {/* Insight Banner */}
          <div className="p-4 bg-blue-500/10 border border-blue-500/30 rounded-xl">
            <h3 className="text-xs font-semibold text-blue-400 mb-3 flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5" />영상 제작 핵심 인사이트
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
              <div className="space-y-0.5">
                <div className="text-zinc-500">최다 업로드 요일</div>
                <div className="text-zinc-100 font-semibold text-sm">
                  {DAY_LABELS[stats.bestDay]}요일
                  <span className="text-zinc-500 font-normal ml-1">({stats.dayCounts[stats.bestDay]}개)</span>
                </div>
                <div className="text-zinc-600">이 요일에 올린 영상이 가장 많이 노출됨</div>
              </div>
              <div className="space-y-0.5">
                <div className="text-zinc-500">최다 업로드 시간대 (KST)</div>
                <div className="text-zinc-100 font-semibold text-sm">
                  {stats.bestHour}
                  <span className="text-zinc-500 font-normal ml-1">({stats.hourCounts[stats.bestHour as HourKey]}개)</span>
                </div>
                <div className="text-zinc-600">이 시간대 업로드 영상이 가장 많음</div>
              </div>
              <div className="space-y-0.5">
                <div className="text-zinc-500">평균 조회수 최고 길이</div>
                <div className="text-zinc-100 font-semibold text-sm">
                  {stats.bestLenByViews}
                </div>
                <div className="text-zinc-600">평균 {fmt(stats.lenAvgViews[stats.bestLenByViews as LenKey])} 조회</div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Video Length Distribution */}
            <Section title="영상 길이 분포" icon={<Clock className="w-4 h-4 text-zinc-400" />}>
              {LEN_BUCKETS_ORDER.map(k => (
                <div key={k}>
                  <StatBar
                    label={k}
                    value={stats.lenCounts[k]}
                    max={Math.max(...Object.values(stats.lenCounts))}
                    suffix="개"
                  />
                  {stats.lenCounts[k] > 0 && (
                    <div className="text-xs text-zinc-600 text-right pr-1">
                      평균 조회수 {fmt(stats.lenAvgViews[k])}
                    </div>
                  )}
                </div>
              ))}
            </Section>

            {/* View Count Distribution */}
            <Section title="조회수 구간 분포" icon={<Eye className="w-4 h-4 text-zinc-400" />}>
              {VIEW_BUCKETS_ORDER.map(k => (
                <StatBar
                  key={k}
                  label={k}
                  value={stats.viewCounts[k]}
                  max={Math.max(...Object.values(stats.viewCounts))}
                  color="bg-emerald-500"
                  suffix="개"
                />
              ))}
            </Section>

            {/* Upload Day Pattern */}
            <Section title="업로드 요일 패턴 (KST)" icon={<Calendar className="w-4 h-4 text-zinc-400" />}>
              {DAY_LABELS.map((day, i) => (
                <StatBar
                  key={day}
                  label={`${day}요일`}
                  value={stats.dayCounts[i]}
                  max={Math.max(...stats.dayCounts)}
                  color="bg-violet-500"
                  suffix="개"
                />
              ))}
            </Section>

            {/* Upload Hour Pattern */}
            <Section title="업로드 시간대 패턴 (KST)" icon={<Clock className="w-4 h-4 text-zinc-400" />}>
              {HOUR_BUCKETS_ORDER.map(k => (
                <StatBar
                  key={k}
                  label={k}
                  value={stats.hourCounts[k]}
                  max={Math.max(...Object.values(stats.hourCounts))}
                  color="bg-amber-500"
                  suffix="개"
                />
              ))}
              {/* Hour detail (24-hour breakdown) */}
              <details className="mt-1">
                <summary className="text-xs text-zinc-600 cursor-pointer hover:text-zinc-400">시간별 상세 보기 ▸</summary>
                <div className="mt-2 space-y-1">
                  {stats.hourDetail.map((cnt, h) => (
                    <StatBar
                      key={h}
                      label={`${String(h).padStart(2, '0')}시`}
                      value={cnt}
                      max={Math.max(...stats.hourDetail)}
                      color="bg-amber-600"
                      suffix="개"
                    />
                  ))}
                </div>
              </details>
            </Section>
          </div>

          {/* Top Channels */}
          <Section title="상위 채널 TOP 10 (등장 횟수 기준)" icon={<Users className="w-4 h-4 text-zinc-400" />}>
            <div className="space-y-1.5">
              {stats.topChannels.map(([channel, info], idx) => (
                <div key={channel} className="flex items-center gap-2 text-xs">
                  <span className="w-5 text-zinc-600 text-right font-mono flex-shrink-0">{idx + 1}</span>
                  <div className="flex-1 min-w-0">
                    <div className="h-5 bg-zinc-800 rounded overflow-hidden">
                      <div
                        className="bg-zinc-600 h-5 rounded flex items-center px-2"
                        style={{ width: `${Math.max((info.count / stats.topChannels[0][1].count) * 100, 5)}%` }}
                      >
                        <span className="text-zinc-200 truncate">{channel}</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0 text-zinc-500">
                    <span className="flex items-center gap-0.5"><Video className="w-3 h-3" />{info.count}개</span>
                    <span className="flex items-center gap-0.5"><Eye className="w-3 h-3" />{fmt(info.totalViews)}</span>
                  </div>
                </div>
              ))}
            </div>
          </Section>

          {/* Top by Engagement Rate */}
          {stats.topByEngagement.length > 0 && (
            <Section title="참여율 높은 영상 TOP 5" icon={<Zap className="w-4 h-4 text-zinc-400" />}>
              <div className="space-y-2">
                {stats.topByEngagement.map((v, idx) => {
                  const engRate = ((v.likeCount + v.commentCount) / v.viewCount * 100).toFixed(2)
                  return (
                    <div key={v.id} className="flex items-start gap-2 text-xs">
                      <span className="w-5 text-zinc-600 text-right font-mono flex-shrink-0 mt-0.5">{idx + 1}</span>
                      <div className="flex-1 min-w-0">
                        <a
                          href={`https://www.youtube.com/watch?v=${v.id}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-zinc-200 hover:text-white line-clamp-1 block"
                        >
                          {v.title}
                        </a>
                        <span className="text-zinc-500">{v.channelTitle} · {fmtSecs(v.durationSecs)}</span>
                      </div>
                      <div className="flex-shrink-0 text-right">
                        <div className="text-emerald-400 font-semibold">{engRate}%</div>
                        <div className="text-zinc-500">{fmt(v.viewCount)} 조회</div>
                      </div>
                    </div>
                  )
                })}
              </div>
            </Section>
          )}
        </>
      )}
    </div>
  )
}
