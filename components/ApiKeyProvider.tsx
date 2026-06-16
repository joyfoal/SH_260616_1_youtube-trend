'use client'

import { createContext, useContext, useState, useEffect, ReactNode } from 'react'

interface ApiKeys {
  youtubeKey: string
  openaiKey: string
}

interface ApiKeyContextValue extends ApiKeys {
  hasKeys: boolean
  setKeys: (keys: ApiKeys) => void
  clearKeys: () => void
}

const ApiKeyContext = createContext<ApiKeyContextValue | null>(null)

const STORAGE_KEY = 'yt_trend_api_keys'

export function ApiKeyProvider({ children }: { children: ReactNode }) {
  const [keys, setKeysState] = useState<ApiKeys>({ youtubeKey: '', openaiKey: '' })
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY)
      if (stored) setKeysState(JSON.parse(stored))
    } catch {}
    setLoaded(true)
  }, [])

  const setKeys = (k: ApiKeys) => {
    setKeysState(k)
    localStorage.setItem(STORAGE_KEY, JSON.stringify(k))
  }

  const clearKeys = () => {
    setKeysState({ youtubeKey: '', openaiKey: '' })
    localStorage.removeItem(STORAGE_KEY)
  }

  const hasKeys = loaded && !!keys.youtubeKey

  return (
    <ApiKeyContext.Provider value={{ ...keys, hasKeys, setKeys, clearKeys }}>
      {loaded ? children : null}
    </ApiKeyContext.Provider>
  )
}

export function useApiKeys(): ApiKeyContextValue {
  const ctx = useContext(ApiKeyContext)
  if (!ctx) throw new Error('useApiKeys must be used within ApiKeyProvider')
  return ctx
}
