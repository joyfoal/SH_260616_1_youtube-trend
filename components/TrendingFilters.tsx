'use client'

import { useRouter, useSearchParams } from 'next/navigation'
import { useCallback, useTransition } from 'react'
import {
  Select, SelectContent, SelectItem, SelectTrigger,
} from '@/components/ui/select'
import { COUNTRIES, VIDEO_CATEGORY_LABELS } from '@/lib/constants'
import { Globe, Tag, List, Video, ListVideo, Brain, BarChart2 } from 'lucide-react'

const MAX_RESULTS_OPTIONS = [
  { value: '50', label: '50개' },
  { value: '100', label: '100개' },
  { value: '200', label: '200개' },
]

export type ContentType = 'video' | 'playlist' | 'stats' | 'deep-analysis'

const CONTENT_TYPES: { key: ContentType; label: string; icon: React.ReactNode }[] = [
  { key: 'video', label: '급상승 동영상', icon: <Video className="w-4 h-4" /> },
  { key: 'playlist', label: '인기 재생목록', icon: <ListVideo className="w-4 h-4" /> },
  { key: 'stats', label: '통계', icon: <BarChart2 className="w-4 h-4" /> },
  { key: 'deep-analysis', label: 'AI 집중 분석', icon: <Brain className="w-4 h-4" /> },
]

export default function TrendingFilters() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [isPending, startTransition] = useTransition()

  const country = searchParams.get('country') ?? 'KR'
  const categoryId = searchParams.get('categoryId') ?? '0'
  const maxResults = searchParams.get('maxResults') ?? '200'
  const contentType = (searchParams.get('contentType') ?? 'video') as ContentType

  const updateParam = useCallback(
    (key: string, value: string | null) => {
      if (!value) return
      const params = new URLSearchParams(searchParams.toString())
      params.set(key, value)
      startTransition(() => router.push(`/?${params}`))
    },
    [router, searchParams]
  )

  const countryLabel = COUNTRIES.find((c) => c.code === country)?.name ?? country
  const categoryLabel =
    categoryId === '0' ? '전체 카테고리' : (VIDEO_CATEGORY_LABELS[categoryId] ?? categoryId)
  const maxResultsLabel = MAX_RESULTS_OPTIONS.find((o) => o.value === maxResults)?.label ?? `${maxResults}개`

  const categories = Object.entries(VIDEO_CATEGORY_LABELS).filter(([id]) => id !== '0')
  const isDeepAnalysisMode = contentType === 'deep-analysis'
  const showCategory = contentType === 'video' || contentType === 'playlist' || contentType === 'stats'

  return (
    <div className="flex flex-col gap-3 mb-4">
      {/* Content type tabs */}
      <div className="flex rounded-xl overflow-hidden border border-zinc-800 w-fit">
        {CONTENT_TYPES.map((t) => (
          <button
            key={t.key}
            onClick={() => updateParam('contentType', t.key)}
            className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium transition-colors ${
              contentType === t.key
                ? 'bg-zinc-800 text-white'
                : 'text-zinc-500 hover:text-zinc-300 hover:bg-zinc-800/50'
            }`}
          >
            {t.icon}
            {t.label}
          </button>
        ))}
      </div>

      {/* Sub-filters — hidden in deep-analysis mode */}
      {!isDeepAnalysisMode && (
        <div className={`flex flex-wrap gap-3 ${isPending ? 'opacity-60 pointer-events-none' : ''}`}>
          <div className="flex items-center gap-2">
            <Globe className="w-4 h-4 text-zinc-400" />
            <Select value={country} onValueChange={(v) => v && updateParam('country', v)}>
              <SelectTrigger className="w-36 bg-zinc-800 border-zinc-700 text-zinc-100">
                <span className="truncate">{countryLabel}</span>
              </SelectTrigger>
              <SelectContent className="bg-zinc-800 border-zinc-700">
                {COUNTRIES.map((c) => (
                  <SelectItem key={c.code} value={c.code} className="text-zinc-100 focus:bg-zinc-700">
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {showCategory && (
            <div className="flex items-center gap-2">
              <Tag className="w-4 h-4 text-zinc-400" />
              <Select value={categoryId} onValueChange={(v) => v && updateParam('categoryId', v)}>
                <SelectTrigger className="w-44 bg-zinc-800 border-zinc-700 text-zinc-100">
                  <span className="truncate">{categoryLabel}</span>
                </SelectTrigger>
                <SelectContent className="bg-zinc-800 border-zinc-700 max-h-72">
                  <SelectItem value="0" className="text-zinc-100 focus:bg-zinc-700">전체 카테고리</SelectItem>
                  {categories.map(([id, label]) => (
                    <SelectItem key={id} value={id} className="text-zinc-100 focus:bg-zinc-700">
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="flex items-center gap-2">
            <List className="w-4 h-4 text-zinc-400" />
            <Select value={maxResults} onValueChange={(v) => v && updateParam('maxResults', v)}>
              <SelectTrigger className="w-28 bg-zinc-800 border-zinc-700 text-zinc-100">
                <span>{maxResultsLabel}</span>
              </SelectTrigger>
              <SelectContent className="bg-zinc-800 border-zinc-700">
                {MAX_RESULTS_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value} className="text-zinc-100 focus:bg-zinc-700">
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {isPending && <span className="text-xs text-zinc-500 self-center animate-pulse">불러오는 중...</span>}
        </div>
      )}
    </div>
  )
}
