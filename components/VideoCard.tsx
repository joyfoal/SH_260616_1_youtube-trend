import Image from 'next/image'
import { VideoItem } from '@/components/MainContent'
import { formatCount, formatDuration, timeAgo } from '@/lib/youtube'
import { Eye, ThumbsUp, MessageCircle, Clock, Info, Clapperboard } from 'lucide-react'

interface VideoCardProps {
  video: VideoItem
  rank?: number
  onDetail?: (video: VideoItem) => void
}

export default function VideoCard({ video, rank, onDetail }: VideoCardProps) {
  const duration = formatDuration(video.duration)

  return (
    <div className="group flex gap-3 p-3 rounded-xl hover:bg-white/5 transition-colors relative">
      {rank !== undefined && (
        <div className="w-8 flex-shrink-0 flex items-start justify-center pt-1">
          <span className={`text-lg font-bold tabular-nums ${rank <= 3 ? 'text-red-400' : 'text-zinc-500'}`}>
            {rank}
          </span>
        </div>
      )}

      <a
        href={`https://www.youtube.com/watch?v=${video.id}`}
        target="_blank"
        rel="noopener noreferrer"
        className="relative flex-shrink-0 rounded-lg overflow-hidden bg-zinc-800"
        style={{ width: video.isShort ? 50 : 160, height: 90 }}
      >
        {video.thumbnailUrl ? (
          <Image
            src={video.thumbnailUrl}
            alt={video.title}
            fill
            className="object-cover group-hover:scale-105 transition-transform duration-300"
            sizes="160px"
          />
        ) : (
          <div className="w-full h-full bg-zinc-700" />
        )}
        {video.isShort ? (
          <span className="absolute bottom-1 left-1/2 -translate-x-1/2 bg-red-600 text-white text-[9px] px-1 py-0.5 rounded font-bold">
            SHORT
          </span>
        ) : duration ? (
          <span className="absolute bottom-1 right-1 bg-black/80 text-white text-xs px-1 py-0.5 rounded font-mono">
            {duration}
          </span>
        ) : null}
      </a>

      <div className="flex-1 min-w-0 flex flex-col gap-1">
        <div className="flex items-start gap-1.5">
          {video.isShort && <Clapperboard className="w-3 h-3 text-red-400 flex-shrink-0 mt-0.5" />}
          <h3 className="text-sm font-medium text-zinc-100 line-clamp-2 leading-snug pr-6">
            {video.title}
          </h3>
        </div>
        <p className="text-xs text-zinc-400">{video.channelTitle}</p>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-auto">
          <span className="flex items-center gap-1 text-xs text-zinc-500">
            <Eye className="w-3 h-3" />{formatCount(video.viewCount)}
          </span>
          <span className="flex items-center gap-1 text-xs text-zinc-500">
            <ThumbsUp className="w-3 h-3" />{formatCount(video.likeCount)}
          </span>
          <span className="flex items-center gap-1 text-xs text-zinc-500">
            <MessageCircle className="w-3 h-3" />{formatCount(video.commentCount)}
          </span>
          <span className="flex items-center gap-1 text-xs text-zinc-500">
            <Clock className="w-3 h-3" />{timeAgo(video.publishedAt)}
          </span>
        </div>
      </div>

      {onDetail && (
        <button
          onClick={() => onDetail(video)}
          className="absolute top-3 right-3 p-1 rounded-md text-zinc-500 hover:text-zinc-200 hover:bg-zinc-700 transition-colors opacity-0 group-hover:opacity-100"
          title="상세 정보"
        >
          <Info className="w-4 h-4" />
        </button>
      )}
    </div>
  )
}
