import { isStopword } from './stopwords'

export interface KeywordFreq {
  word: string
  count: number
}

function tokenize(text: string): string[] {
  // Remove URLs, HTML tags, special chars; split on whitespace and punctuation
  return text
    .replace(/https?:\/\/\S+/g, '')
    .replace(/<[^>]+>/g, '')
    .replace(/[^\w가-힣぀-ヿ一-鿿 ]/g, ' ')
    .split(/\s+/)
    .map((w) => w.trim())
    .filter((w) => w.length >= 2)
}

export function extractKeywords(texts: string[], topN = 30): KeywordFreq[] {
  const freq = new Map<string, number>()

  for (const text of texts) {
    const tokens = tokenize(text)
    const seen = new Set<string>() // count each word once per text
    for (const token of tokens) {
      if (isStopword(token) || seen.has(token)) continue
      seen.add(token)
      freq.set(token, (freq.get(token) ?? 0) + 1)
    }
  }

  return Array.from(freq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, topN)
    .map(([word, count]) => ({ word, count }))
}

export function videosToCSV(videos: {
  id: string
  title: string
  channelTitle: string
  viewCount: string
  likeCount: string
  commentCount: string
  publishedAt: string
  categoryId: string
  duration: string
}[]): string {
  const header = ['순위', '제목', '채널', '조회수', '좋아요', '댓글수', '게시일', '카테고리', '영상길이', 'URL']
  const rows = videos.map((v, i) => [
    i + 1,
    `"${v.title.replace(/"/g, '""')}"`,
    `"${v.channelTitle.replace(/"/g, '""')}"`,
    v.viewCount,
    v.likeCount,
    v.commentCount,
    new Date(v.publishedAt).toLocaleDateString('ko-KR'),
    v.categoryId,
    v.duration,
    `https://www.youtube.com/watch?v=${v.id}`,
  ])
  return [header.join(','), ...rows.map((r) => r.join(','))].join('\n')
}
