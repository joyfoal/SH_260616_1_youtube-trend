import Image from 'next/image'
import { PlaylistItem } from '@/app/api/playlists/route'
import { ListVideo, Clock } from 'lucide-react'
import { timeAgo } from '@/lib/youtube'

interface Props {
  playlist: PlaylistItem
  rank?: number
}

export default function PlaylistCard({ playlist, rank }: Props) {
  return (
    <a
      href={`https://www.youtube.com/playlist?list=${playlist.id}`}
      target="_blank"
      rel="noopener noreferrer"
      className="group flex gap-3 p-3 rounded-xl hover:bg-white/5 transition-colors"
    >
      {rank !== undefined && (
        <div className="w-8 flex-shrink-0 flex items-start justify-center pt-1">
          <span className={`text-lg font-bold tabular-nums ${rank <= 3 ? 'text-red-400' : 'text-zinc-500'}`}>
            {rank}
          </span>
        </div>
      )}

      <div className="relative w-40 h-[90px] flex-shrink-0 rounded-lg overflow-hidden bg-zinc-800">
        {playlist.thumbnailUrl ? (
          <Image
            src={playlist.thumbnailUrl}
            alt={playlist.title}
            fill
            className="object-cover group-hover:scale-105 transition-transform duration-300"
            sizes="160px"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-zinc-700">
            <ListVideo className="w-8 h-8 text-zinc-500" />
          </div>
        )}
        <div className="absolute inset-0 bg-black/40 flex items-end justify-end p-1">
          <span className="flex items-center gap-1 bg-black/80 text-white text-xs px-1.5 py-0.5 rounded font-mono">
            <ListVideo className="w-3 h-3" />
            {playlist.videoCount.toLocaleString()}
          </span>
        </div>
      </div>

      <div className="flex-1 min-w-0 flex flex-col gap-1">
        <h3 className="text-sm font-medium text-zinc-100 line-clamp-2 group-hover:text-white leading-snug">
          {playlist.title}
        </h3>
        <p className="text-xs text-zinc-400">{playlist.channelTitle}</p>
        {playlist.description && (
          <p className="text-xs text-zinc-600 line-clamp-1">{playlist.description}</p>
        )}
        <div className="flex items-center gap-1 mt-auto text-xs text-zinc-500">
          <Clock className="w-3 h-3" />
          {timeAgo(playlist.publishedAt)}
        </div>
      </div>
    </a>
  )
}
