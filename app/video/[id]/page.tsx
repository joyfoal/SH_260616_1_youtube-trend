import { notFound } from 'next/navigation'
import Link from 'next/link'
import { fetchVideoDetail, fetchComments, formatCount, timeAgo } from '@/lib/youtube'
import { VIDEO_CATEGORY_LABELS } from '@/lib/constants'
import CommentList from '@/components/CommentList'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { Eye, ThumbsUp, MessageCircle, Calendar, ArrowLeft } from 'lucide-react'

interface PageProps {
  params: Promise<{ id: string }>
}

export default async function VideoPage({ params }: PageProps) {
  const { id } = await params

  const [video, commentsData] = await Promise.all([
    fetchVideoDetail(id).catch(() => null),
    fetchComments(id, 50, '').catch(() => ({ comments: [], nextPageToken: null, totalResults: 0 })),
  ])

  if (!video) notFound()

  const categoryLabel = VIDEO_CATEGORY_LABELS[video.categoryId] ?? '기타'

  return (
    <div className="max-w-4xl mx-auto">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-sm text-zinc-400 hover:text-white transition-colors mb-4"
      >
        <ArrowLeft className="w-4 h-4" />
        목록으로 돌아가기
      </Link>

      {/* YouTube 플레이어 */}
      <div className="relative w-full aspect-video rounded-xl overflow-hidden bg-black mb-5">
        <iframe
          src={`https://www.youtube.com/embed/${id}?rel=0`}
          title={video.title}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
          className="w-full h-full"
        />
      </div>

      {/* 영상 정보 */}
      <div className="space-y-3 mb-5">
        <h1 className="text-lg font-semibold leading-snug">{video.title}</h1>
        <div className="flex flex-wrap items-center gap-3">
          <Link
            href={`https://www.youtube.com/channel/${video.channelId}`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-sm font-medium text-zinc-300 hover:text-white transition-colors"
          >
            {video.channelTitle}
          </Link>
          <Badge variant="outline" className="border-zinc-700 text-zinc-400 text-xs">
            {categoryLabel}
          </Badge>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-sm text-zinc-400">
          <span className="flex items-center gap-1.5">
            <Eye className="w-4 h-4" />
            조회수 {formatCount(video.viewCount)}회
          </span>
          <span className="flex items-center gap-1.5">
            <ThumbsUp className="w-4 h-4" />
            {formatCount(video.likeCount)}
          </span>
          <span className="flex items-center gap-1.5">
            <MessageCircle className="w-4 h-4" />
            댓글 {formatCount(video.commentCount)}개
          </span>
          <span className="flex items-center gap-1.5">
            <Calendar className="w-4 h-4" />
            {timeAgo(video.publishedAt)}
          </span>
        </div>

        {video.description && (
          <details className="group">
            <summary className="cursor-pointer text-sm text-zinc-400 hover:text-white transition-colors select-none">
              설명 보기
            </summary>
            <p className="mt-2 text-sm text-zinc-400 leading-relaxed whitespace-pre-line line-clamp-10 group-open:line-clamp-none">
              {video.description}
            </p>
          </details>
        )}
      </div>

      <Separator className="bg-zinc-800 mb-5" />

      {/* 댓글 */}
      <CommentList
        videoId={id}
        initialComments={commentsData.comments}
        initialNextPageToken={commentsData.nextPageToken}
        totalResults={commentsData.totalResults}
      />
    </div>
  )
}
