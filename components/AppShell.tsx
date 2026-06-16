'use client'

import Link from 'next/link'
import { useState } from 'react'
import { ApiKeyProvider, useApiKeys } from '@/components/ApiKeyProvider'
import ApiKeySetup from '@/components/ApiKeySetup'
import { TrendingUp, Settings } from 'lucide-react'

function Shell({ children }: { children: React.ReactNode }) {
  const { hasKeys } = useApiKeys()
  const [showSettings, setShowSettings] = useState(false)

  if (!hasKeys || showSettings) {
    return (
      <div>
        {showSettings && (
          <div className="fixed inset-0 z-50 bg-zinc-950/95 overflow-auto">
            <button
              onClick={() => setShowSettings(false)}
              className="absolute top-4 right-4 text-zinc-400 hover:text-white text-sm px-3 py-1.5 rounded-lg bg-zinc-800"
            >
              닫기
            </button>
            <ApiKeySetup />
          </div>
        )}
        {!showSettings && <ApiKeySetup />}
      </div>
    )
  }

  return (
    <>
      <header className="sticky top-0 z-50 border-b border-zinc-800 bg-zinc-950/90 backdrop-blur">
        <div className="max-w-7xl mx-auto px-4 h-14 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2 font-bold text-lg text-white hover:text-red-400 transition-colors">
            <TrendingUp className="w-5 h-5 text-red-500" />
            YouTube 트렌드
          </Link>
          <button
            onClick={() => setShowSettings(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors"
            title="API 키 설정"
          >
            <Settings className="w-4 h-4" />
            설정
          </button>
        </div>
      </header>
      <main className="max-w-7xl mx-auto px-4 py-6">{children}</main>

      {showSettings && (
        <div className="fixed inset-0 z-50 bg-zinc-950/95 overflow-auto">
          <button
            onClick={() => setShowSettings(false)}
            className="absolute top-4 right-4 text-zinc-400 hover:text-white text-sm px-3 py-1.5 rounded-lg bg-zinc-800"
          >
            닫기
          </button>
          <ApiKeySetup />
        </div>
      )}
    </>
  )
}

export default function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <ApiKeyProvider>
      <Shell>{children}</Shell>
    </ApiKeyProvider>
  )
}
