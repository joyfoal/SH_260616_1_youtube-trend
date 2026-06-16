'use client'

import { useState, useEffect } from 'react'
import Image from 'next/image'
import { VideoItem } from '@/components/MainContent'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { formatCount, timeAgo } from '@/lib/youtube'
import { VIDEO_CATEGORY_LABELS } from '@/lib/constants'
import { Eye, ThumbsUp, MessageCircle, Calendar, ExternalLink, Clapperboard } from 'lucide-react'

interface CommentItem {
  id: string
  authorName: string
  authorProfileUrl: string
  text: string
  likeCount: number
  publishedAt: string
  replies: { id: string; authorName: string; authorProfileUrl: string; text: string; likeCount: number; publishedAt: string }[]
}

interface Props {
  video: VideoItem | null
  onClose: () => void
  youtubeKey: string
}

export default function VideoDetailModal({ video, onClose, youtubeKey }: Props) {
  const [comments, setComments] = useState<CommentItem[]>([])
  const [loadingComments, setLoadingComments] = useState(false)
  const [nextPageToken, setNextPageToken] = useState<string | null>(null)

  useEffect(() => {
    if (!video) return
    setComments([])
    setNextPageToken(null)
    setLoadingComments(true)
    fetch(`/api/comments/${video.id}?maxResults=20`, {
      headers: { 'X-YouTube-Api-Key': youtubeKey },
    })
      .then((r) => r.json())
      .then((d) => { setComments(d.comments ?? []); setNextPageToken(d.nextPageToken ?? null) })
      .catch(() => {})
      .finally(() => setLoadingComments(false))
  }, [video, youtubeKey])

  const loadMore = async () => {
    if (!video || !nextPageToken) return
    setLoadingComments(true)
    const d = await fetch(
      `/api/comments/${video.id}?maxResults=20&pageToken=${encodeURIComponent(nextPageToken)}`,
      { headers: { 'X-YouTube-Api-Key': youtubeKey } }
    ).then((r) => r.json())
    setComments((p) => [...p, ...(d.comments ?? [])])
    setNextPageToken(d.nextPageToken ?? null)
    setLoadingComments(false)
  }

  if (!video) return null
  const categoryLabel = VIDEO_CATEGORY_LABELS[video.categoryId] ?? '기타'

  return (
    <Dialog open={!!video} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-3xl bg-zinc-900 border-zinc-700 text-zinc-100 p-0 overflow-hidden">
        <ScrollArea className="max-h-[90vh]">
          <div className="p-6 space-y-4">
            <DialogHeader>
              <DialogTitle className="text-base leading-snug text-left pr-6 flex items-center gap-2">
                {video.isShort && <Clapperboard className="w-4 h-4 text-red-400 flex-shrink-0" />}
                {video.title}
              </DialogTitle>
            </DialogHeader>

            <div className="relative w-full aspect-video rounded-lg overflow-hidden bg-black">
              <iframe
                src={`https://www.youtube.com/embed/${video.id}?rel=0`}
                title={video.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                className="w-full h-full"
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-zinc-300">{video.channelTitle}</span>
                <div className="flex items-center gap-2">
                  {video.isShort && (
                    <Badge className="bg-red-600/20 text-red-400 border-red-700 text-xs">쇼츠</Badge>
                  )}
                  <Badge variant="outline" className="border-zinc-600 text-zinc-400 text-xs">{categoryLabel}</Badge>
                  <a href={`https://www.youtube.com/watch?v=${video.id}`} target="_blank" rel="noopener noreferrer"
                    className="text-zinc-500 hover:text-zinc-300">
                    <ExternalLink className="w-4 h-4" />
                  </a>
                </div>
              </div>
              <div className="flex flex-wrap gap-4 text-sm text-zinc-400">
                <span className="flex items-center gap-1.5"><Eye className="w-4 h-4" />{formatCount(video.viewCount)}회</span>
                <span className="flex items-center gap-1.5"><ThumbsUp className="w-4 h-4" />{formatCount(video.likeCount)}</span>
                <span className="flex items-center gap-1.5"><MessageCircle className="w-4 h-4" />댓글 {formatCount(video.commentCount)}개</span>
                <span className="flex items-center gap-1.5"><Calendar className="w-4 h-4" />{timeAgo(video.publishedAt)}</span>
              </div>
              {video.description && (
                <details className="group">
                  <summary className="cursor-pointer text-xs text-zinc-500 hover:text-zinc-300 transition-colors select-none">설명 보기</summary>
                  <p className="mt-2 text-xs text-zinc-400 leading-relaxed whitespace-pre-line line-clamp-6 group-open:line-clamp-none">
                    {video.description}
                  </p>
                </details>
              )}
            </div>

            <Separator className="bg-zinc-800" />

            <div>
              <p className="text-sm font-medium mb-3 text-zinc-300">댓글 {formatCount(video.commentCount)}개</p>
              {loadingComments && comments.length === 0 ? (
                <div className="space-y-3">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="flex gap-2">
                      <div className="w-7 h-7 rounded-full bg-zinc-800 animate-pulse flex-shrink-0" />
                      <div className="flex-1 space-y-1.5">
                        <div className="h-3 bg-zinc-800 rounded animate-pulse w-24" />
                        <div className="h-3 bg-zinc-800 rounded animate-pulse w-full" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="space-y-4">
                  {comments.map((c) => (
                    <div key={c.id} className="flex gap-2.5">
                      <div className="w-7 h-7 rounded-full overflow-hidden flex-shrink-0 bg-zinc-700">
                        {c.authorProfileUrl
                          ? <Image src={c.authorProfileUrl} alt={c.authorName} width={28} height={28} className="w-full h-full object-cover" />
                          : <div className="w-full h-full flex items-center justify-center text-zinc-400 text-xs font-bold">{c.authorName.charAt(0).toUpperCase()}</div>
                        }
                      </div>
                      <div>
                        <div className="flex items-center gap-2 mb-0.5">
                          <span className="text-xs font-medium text-zinc-400">{c.authorName}</span>
                          <span className="text-xs text-zinc-600">{timeAgo(c.publishedAt)}</span>
                        </div>
                        <p className="text-xs text-zinc-300 leading-relaxed" dangerouslySetInnerHTML={{ __html: c.text }} />
                      </div>
                    </div>
                  ))}
                  {nextPageToken && (
                    <button onClick={loadMore} disabled={loadingComments}
                      className="text-xs text-blue-400 hover:text-blue-300 disabled:opacity-50">
                      {loadingComments ? '불러오는 중...' : '댓글 더 보기'}
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  )
}
