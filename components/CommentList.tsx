'use client'

import { useState, useCallback } from 'react'
import Image from 'next/image'
import { CommentItem } from '@/lib/youtube'
import { timeAgo, formatCount } from '@/lib/youtube'
import { ThumbsUp, ChevronDown, ChevronUp, MessageSquare } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'

interface CommentListProps {
  videoId: string
  initialComments: CommentItem[]
  initialNextPageToken: string | null
  totalResults: number
}

function CommentItemView({ comment, isReply = false }: { comment: CommentItem | import('@/lib/youtube').ReplyItem; isReply?: boolean }) {
  return (
    <div className={`flex gap-3 ${isReply ? 'pl-10' : ''}`}>
      <div className="w-8 h-8 rounded-full overflow-hidden flex-shrink-0 bg-zinc-700">
        {comment.authorProfileUrl ? (
          <Image
            src={comment.authorProfileUrl}
            alt={comment.authorName}
            width={32}
            height={32}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-zinc-400 text-xs font-bold">
            {comment.authorName.charAt(0).toUpperCase()}
          </div>
        )}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1">
          <span className="text-xs font-medium text-zinc-300">{comment.authorName}</span>
          <span className="text-xs text-zinc-600">{timeAgo(comment.publishedAt)}</span>
        </div>
        <p
          className="text-sm text-zinc-300 leading-relaxed"
          dangerouslySetInnerHTML={{ __html: comment.text }}
        />
        {comment.likeCount > 0 && (
          <div className="flex items-center gap-1 mt-1.5 text-xs text-zinc-500">
            <ThumbsUp className="w-3 h-3" />
            <span>{formatCount(comment.likeCount)}</span>
          </div>
        )}
      </div>
    </div>
  )
}

function ThreadItem({ comment }: { comment: CommentItem }) {
  const [showReplies, setShowReplies] = useState(false)
  const hasReplies = comment.replies.length > 0

  return (
    <div className="space-y-3">
      <CommentItemView comment={comment} />
      {hasReplies && (
        <div className="pl-11">
          <button
            onClick={() => setShowReplies(!showReplies)}
            className="flex items-center gap-1 text-xs text-blue-400 hover:text-blue-300 transition-colors"
          >
            {showReplies ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
            답글 {comment.replies.length}개
          </button>
          {showReplies && (
            <div className="mt-3 space-y-3">
              {comment.replies.map((reply) => (
                <CommentItemView key={reply.id} comment={reply} isReply />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export default function CommentList({
  videoId,
  initialComments,
  initialNextPageToken,
  totalResults,
}: CommentListProps) {
  const [comments, setComments] = useState<CommentItem[]>(initialComments)
  const [nextPageToken, setNextPageToken] = useState<string | null>(initialNextPageToken)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const loadMore = useCallback(async () => {
    if (!nextPageToken || loading) return
    setLoading(true)
    setError(null)
    try {
      const res = await fetch(
        `/api/comments/${videoId}?maxResults=50&pageToken=${encodeURIComponent(nextPageToken)}`
      )
      if (!res.ok) throw new Error('댓글을 불러올 수 없습니다')
      const data = await res.json()
      setComments((prev) => [...prev, ...data.comments])
      setNextPageToken(data.nextPageToken ?? null)
    } catch (err) {
      setError(err instanceof Error ? err.message : '오류 발생')
    } finally {
      setLoading(false)
    }
  }, [videoId, nextPageToken, loading])

  if (comments.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 py-12 text-zinc-500">
        <MessageSquare className="w-8 h-8" />
        <p className="text-sm">댓글이 없습니다</p>
      </div>
    )
  }

  return (
    <div>
      <div className="flex items-center gap-2 mb-4">
        <MessageSquare className="w-5 h-5 text-zinc-400" />
        <h2 className="text-base font-semibold text-zinc-100">
          댓글 {totalResults.toLocaleString()}개
        </h2>
      </div>
      <div className="space-y-5">
        {comments.map((comment, idx) => (
          <div key={comment.id}>
            <ThreadItem comment={comment} />
            {idx < comments.length - 1 && <Separator className="mt-5 bg-zinc-800" />}
          </div>
        ))}
      </div>
      {error && <p className="text-red-400 text-sm mt-4">{error}</p>}
      {nextPageToken && (
        <div className="mt-6 flex justify-center">
          <Button
            variant="outline"
            onClick={loadMore}
            disabled={loading}
            className="border-zinc-700 text-zinc-300 hover:bg-zinc-800 hover:text-white"
          >
            {loading ? '불러오는 중...' : '댓글 더 보기'}
          </Button>
        </div>
      )}
    </div>
  )
}
