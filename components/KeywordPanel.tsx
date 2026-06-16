'use client'

import { useMemo, useState } from 'react'
import { VideoItem } from '@/components/MainContent'
import { extractKeywords, KeywordFreq } from '@/lib/keywords'
import { VIDEO_CATEGORY_LABELS } from '@/lib/constants'
import { Hash, AlignLeft, Tag } from 'lucide-react'

interface Props {
  videos: VideoItem[]
}

function FreqBar({ word, count, max }: { word: string; count: number; max: number }) {
  const pct = Math.round((count / max) * 100)
  return (
    <div className="flex items-center gap-2 group">
      <div className="w-24 text-xs text-zinc-300 truncate text-right flex-shrink-0">{word}</div>
      <div className="flex-1 h-5 bg-zinc-800 rounded overflow-hidden">
        <div
          className="h-full bg-red-500/70 rounded transition-all duration-500 flex items-center px-1.5"
          style={{ width: `${pct}%` }}
        >
          <span className="text-[10px] text-white font-medium">{count}</span>
        </div>
      </div>
    </div>
  )
}

function KeywordSection({ title, icon, keywords }: { title: string; icon: React.ReactNode; keywords: KeywordFreq[] }) {
  const max = keywords[0]?.count ?? 1
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2 text-sm font-medium text-zinc-300">
        {icon}
        {title}
      </div>
      <div className="space-y-1.5">
        {keywords.slice(0, 20).map((k) => (
          <FreqBar key={k.word} word={k.word} count={k.count} max={max} />
        ))}
      </div>
    </div>
  )
}

export default function KeywordPanel({ videos }: Props) {
  const [activeSection, setActiveSection] = useState<'title' | 'desc' | 'category'>('title')

  const titleKeywords = useMemo(
    () => extractKeywords(videos.map((v) => v.title), 30),
    [videos]
  )

  const descKeywords = useMemo(
    () => extractKeywords(videos.map((v) => v.description).filter(Boolean), 30),
    [videos]
  )

  const categoryKeywords = useMemo(() => {
    const byCategory: Record<string, string[]> = {}
    for (const v of videos) {
      const cat = VIDEO_CATEGORY_LABELS[v.categoryId] ?? `카테고리 ${v.categoryId}`
      if (!byCategory[cat]) byCategory[cat] = []
      byCategory[cat].push(v.title)
    }
    return Object.entries(byCategory)
      .sort((a, b) => b[1].length - a[1].length)
      .map(([cat, titles]) => ({
        category: cat,
        count: titles.length,
        keywords: extractKeywords(titles, 8),
      }))
  }, [videos])

  const tabs = [
    { key: 'title' as const, label: '제목 키워드', icon: <Hash className="w-3.5 h-3.5" /> },
    { key: 'desc' as const, label: '설명문 키워드', icon: <AlignLeft className="w-3.5 h-3.5" /> },
    { key: 'category' as const, label: '카테고리별', icon: <Tag className="w-3.5 h-3.5" /> },
  ]

  return (
    <div className="space-y-4">
      <div className="flex gap-1 bg-zinc-800/50 p-1 rounded-lg w-fit">
        {tabs.map((t) => (
          <button
            key={t.key}
            onClick={() => setActiveSection(t.key)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
              activeSection === t.key
                ? 'bg-zinc-700 text-white'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            {t.icon}
            {t.label}
          </button>
        ))}
      </div>

      {activeSection === 'title' && (
        <KeywordSection
          title={`제목 키워드 빈도 (총 ${videos.length}개 영상)`}
          icon={<Hash className="w-4 h-4 text-red-400" />}
          keywords={titleKeywords}
        />
      )}

      {activeSection === 'desc' && (
        <KeywordSection
          title="설명문 키워드 빈도"
          icon={<AlignLeft className="w-4 h-4 text-blue-400" />}
          keywords={descKeywords}
        />
      )}

      {activeSection === 'category' && (
        <div className="space-y-5">
          {categoryKeywords.map(({ category, count, keywords }) => (
            <div key={category} className="space-y-2">
              <div className="flex items-center gap-2">
                <Tag className="w-3.5 h-3.5 text-green-400" />
                <span className="text-sm font-medium text-zinc-200">{category}</span>
                <span className="text-xs text-zinc-500">{count}개 영상</span>
              </div>
              <div className="flex flex-wrap gap-1.5 pl-5">
                {keywords.map((k) => (
                  <span
                    key={k.word}
                    className="px-2 py-0.5 rounded-full bg-zinc-800 text-xs text-zinc-300 border border-zinc-700"
                  >
                    {k.word}
                    <span className="text-zinc-500 ml-1">{k.count}</span>
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
