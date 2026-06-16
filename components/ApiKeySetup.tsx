'use client'

import { useState } from 'react'
import { useApiKeys } from '@/components/ApiKeyProvider'
import { KeyRound, PlayCircle, Bot, Eye, EyeOff, CheckCircle } from 'lucide-react'

export default function ApiKeySetup() {
  const { setKeys, youtubeKey, openaiKey } = useApiKeys()
  const [ytKey, setYtKey] = useState(youtubeKey)
  const [aiKey, setAiKey] = useState(openaiKey)
  const [showYt, setShowYt] = useState(false)
  const [showAi, setShowAi] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSave = async () => {
    if (!ytKey.trim()) {
      setError('YouTube API 키는 필수입니다.')
      return
    }
    setLoading(true)
    setError('')
    // Validate YouTube key with a quick test call
    try {
      const res = await fetch(
        `https://www.googleapis.com/youtube/v3/videoCategories?part=snippet&regionCode=KR&key=${ytKey.trim()}`
      )
      if (!res.ok) {
        const d = await res.json()
        throw new Error(d?.error?.message ?? 'YouTube API 키가 유효하지 않습니다.')
      }
      setKeys({ youtubeKey: ytKey.trim(), openaiKey: aiKey.trim() })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'API 키 확인에 실패했습니다.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-zinc-950 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-red-600/20 border border-red-600/30 mb-4">
            <KeyRound className="w-7 h-7 text-red-400" />
          </div>
          <h1 className="text-2xl font-bold text-white mb-2">API 키 설정</h1>
          <p className="text-sm text-zinc-400">
            YouTube 트렌드 분석을 시작하려면 API 키를 입력하세요.
            <br />
            키는 이 브라우저에만 저장됩니다.
          </p>
        </div>

        <div className="space-y-4">
          {/* YouTube API Key */}
          <div className="space-y-1.5">
            <label className="flex items-center gap-2 text-sm font-medium text-zinc-300">
              <PlayCircle className="w-4 h-4 text-red-500" />
              YouTube Data API v3 키
              <span className="text-red-400 text-xs">필수</span>
            </label>
            <div className="relative">
              <input
                type={showYt ? 'text' : 'password'}
                value={ytKey}
                onChange={(e) => setYtKey(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSave()}
                placeholder="AIzaSy..."
                className="w-full px-3 py-2.5 pr-10 bg-zinc-800 border border-zinc-700 rounded-lg text-sm text-zinc-100 placeholder-zinc-600 focus:outline-none focus:border-zinc-500 font-mono"
              />
              <button
                type="button"
                onClick={() => setShowYt(!showYt)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300"
              >
                {showYt ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            <p className="text-xs text-zinc-600">
              Google Cloud Console → YouTube Data API v3 활성화 후 발급
            </p>
          </div>

          {/* OpenAI API Key */}
          <div className="space-y-1.5">
            <label className="flex items-center gap-2 text-sm font-medium text-zinc-300">
              <Bot className="w-4 h-4 text-green-400" />
              OpenAI API 키
              <span className="text-zinc-500 text-xs">선택 (AI 요약에 필요)</span>
            </label>
            <div className="relative">
              <input
                type={showAi ? 'text' : 'password'}
                value={aiKey}
                onChange={(e) => setAiKey(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSave()}
                placeholder="sk-..."
                className="w-full px-3 py-2.5 pr-10 bg-zinc-800 border border-zinc-700 rounded-lg text-sm text-zinc-100 placeholder-zinc-600 focus:outline-none focus:border-zinc-500 font-mono"
              />
              <button
                type="button"
                onClick={() => setShowAi(!showAi)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300"
              >
                {showAi ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            <p className="text-xs text-zinc-600">platform.openai.com → API Keys에서 발급</p>
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-red-900/30 border border-red-800 text-red-300 text-sm">
              {error}
            </div>
          )}

          <button
            onClick={handleSave}
            disabled={loading || !ytKey.trim()}
            className="w-full py-2.5 bg-red-600 hover:bg-red-500 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-lg text-sm font-medium transition-colors flex items-center justify-center gap-2"
          >
            {loading ? (
              <>
                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                키 확인 중...
              </>
            ) : (
              <>
                <CheckCircle className="w-4 h-4" />
                저장하고 시작하기
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  )
}
