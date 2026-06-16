const API_KEY = process.env.YOUTUBE_API_KEY
const BASE_URL = 'https://www.googleapis.com/youtube/v3'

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
}

export interface CommentItem {
  id: string
  authorName: string
  authorProfileUrl: string
  text: string
  likeCount: number
  publishedAt: string
  replies: ReplyItem[]
}

export interface ReplyItem {
  id: string
  authorName: string
  authorProfileUrl: string
  text: string
  likeCount: number
  publishedAt: string
}

export interface CommentsResponse {
  comments: CommentItem[]
  nextPageToken: string | null
  totalResults: number
}

export interface CategoryItem {
  id: string
  title: string
}

function requireApiKey(): string {
  if (!API_KEY) throw new Error('YOUTUBE_API_KEY is not set')
  return API_KEY
}

async function ytFetch<T>(endpoint: string, params: Record<string, string>): Promise<T> {
  const key = requireApiKey()
  const url = new URL(`${BASE_URL}/${endpoint}`)
  url.searchParams.set('key', key)
  for (const [k, v] of Object.entries(params)) {
    if (v) url.searchParams.set(k, v)
  }
  const res = await fetch(url.toString(), { next: { revalidate: 300 } })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err?.error?.message ?? `YouTube API error: ${res.status}`)
  }
  return res.json() as Promise<T>
}

export async function fetchTrendingVideos(
  regionCode: string,
  categoryId: string,
  maxResults: number
): Promise<VideoItem[]> {
  // YouTube API allows max 50 per request; fetch in pages if needed
  const perPage = Math.min(maxResults, 50)
  const pages = Math.ceil(maxResults / 50)
  const videos: VideoItem[] = []
  let pageToken = ''

  for (let i = 0; i < pages; i++) {
    const remaining = maxResults - videos.length
    const count = Math.min(remaining, 50)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const data = await ytFetch<any>('videos', {
      part: 'snippet,statistics,contentDetails',
      chart: 'mostPopular',
      regionCode,
      videoCategoryId: categoryId === '0' ? '' : categoryId,
      maxResults: String(Math.min(count, perPage)),
      pageToken,
    })
    for (const item of data.items ?? []) {
      videos.push(mapVideoItem(item))
    }
    pageToken = data.nextPageToken ?? ''
    if (!pageToken) break
  }

  return videos
}

export async function fetchVideosByIds(ids: string[]): Promise<VideoItem[]> {
  if (ids.length === 0) return []
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const data = await ytFetch<any>('videos', {
    part: 'snippet,statistics,contentDetails',
    id: ids.join(','),
  })
  return (data.items ?? []).map(mapVideoItem)
}

export async function fetchVideoDetail(videoId: string): Promise<VideoItem | null> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const data = await ytFetch<any>('videos', {
    part: 'snippet,statistics,contentDetails',
    id: videoId,
  })
  const item = data.items?.[0]
  return item ? mapVideoItem(item) : null
}

export async function fetchComments(
  videoId: string,
  maxResults: number,
  pageToken: string
): Promise<CommentsResponse> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const data = await ytFetch<any>('commentThreads', {
    part: 'snippet,replies',
    videoId,
    maxResults: String(maxResults),
    pageToken,
    order: 'relevance',
  })

  const comments: CommentItem[] = (data.items ?? []).map(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (item: any): CommentItem => {
      const top = item.snippet.topLevelComment.snippet
      return {
        id: item.id,
        authorName: top.authorDisplayName,
        authorProfileUrl: top.authorProfileImageUrl,
        text: top.textDisplay,
        likeCount: top.likeCount,
        publishedAt: top.publishedAt,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        replies: (item.replies?.comments ?? []).map((r: any): ReplyItem => {
          const rs = r.snippet
          return {
            id: r.id,
            authorName: rs.authorDisplayName,
            authorProfileUrl: rs.authorProfileImageUrl,
            text: rs.textDisplay,
            likeCount: rs.likeCount,
            publishedAt: rs.publishedAt,
          }
        }),
      }
    }
  )

  return {
    comments,
    nextPageToken: data.nextPageToken ?? null,
    totalResults: data.pageInfo?.totalResults ?? 0,
  }
}

// Country → education search keyword mapping
const EDUCATION_KEYWORDS: Record<string, string> = {
  KR: '교육 강의',
  JP: '教育 学習',
  TW: '教育 學習',
  TH: 'การศึกษา',
  DE: 'Bildung Lernen',
  FR: 'éducation cours',
  BR: 'educação aprendizado',
  MX: 'educación aprendizaje',
  IN: 'education learning hindi',
}

const DEFAULT_EDUCATION_KEYWORD = 'education tutorial'

export async function fetchEducationVideos(
  regionCode: string,
  maxResults: number
): Promise<VideoItem[]> {
  const keyword = EDUCATION_KEYWORDS[regionCode] ?? DEFAULT_EDUCATION_KEYWORD

  // Step 1: search for video IDs
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const searchData = await ytFetch<any>('search', {
    part: 'id',
    type: 'video',
    q: keyword,
    order: 'viewCount',
    regionCode,
    maxResults: String(Math.min(maxResults, 50)),
  })

  const ids: string[] = (searchData.items ?? []).map((i: { id: { videoId: string } }) => i.id.videoId)
  if (ids.length === 0) return []

  // Step 2: fetch full video details for the IDs
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const videoData = await ytFetch<any>('videos', {
    part: 'snippet,statistics,contentDetails',
    id: ids.join(','),
  })

  return (videoData.items ?? []).map(mapVideoItem)
}

export async function fetchCategories(regionCode: string): Promise<CategoryItem[]> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const data = await ytFetch<any>('videoCategories', {
    part: 'snippet',
    regionCode,
    hl: 'ko',
  })
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (data.items ?? []).map((item: any): CategoryItem => ({
    id: item.id,
    title: item.snippet.title,
  }))
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapVideoItem(item: any): VideoItem {
  return {
    id: item.id,
    title: item.snippet.title,
    description: item.snippet.description,
    channelTitle: item.snippet.channelTitle,
    channelId: item.snippet.channelId,
    thumbnailUrl:
      item.snippet.thumbnails?.high?.url ??
      item.snippet.thumbnails?.medium?.url ??
      item.snippet.thumbnails?.default?.url ??
      '',
    publishedAt: item.snippet.publishedAt,
    viewCount: item.statistics?.viewCount ?? '0',
    likeCount: item.statistics?.likeCount ?? '0',
    commentCount: item.statistics?.commentCount ?? '0',
    duration: item.contentDetails?.duration ?? '',
    categoryId: item.snippet?.categoryId ?? '',
  }
}

export function formatCount(count: string | number): string {
  const n = typeof count === 'string' ? parseInt(count, 10) : count
  if (isNaN(n)) return '0'
  if (n >= 100_000_000) return `${(n / 100_000_000).toFixed(1)}억`
  if (n >= 10_000) return `${(n / 10_000).toFixed(1)}만`
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}천`
  return n.toLocaleString()
}

export function formatDuration(iso: string): string {
  const match = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/)
  if (!match) return ''
  const h = parseInt(match[1] ?? '0')
  const m = parseInt(match[2] ?? '0')
  const s = parseInt(match[3] ?? '0')
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
  return `${m}:${String(s).padStart(2, '0')}`
}

export function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime()
  const minutes = Math.floor(diff / 60000)
  const hours = Math.floor(minutes / 60)
  const days = Math.floor(hours / 24)
  const months = Math.floor(days / 30)
  const years = Math.floor(days / 365)
  if (years > 0) return `${years}년 전`
  if (months > 0) return `${months}개월 전`
  if (days > 0) return `${days}일 전`
  if (hours > 0) return `${hours}시간 전`
  if (minutes > 0) return `${minutes}분 전`
  return '방금 전'
}
