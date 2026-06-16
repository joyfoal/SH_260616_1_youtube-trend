import { Suspense } from 'react'
import TrendingFilters from '@/components/TrendingFilters'
import MainContent from '@/components/MainContent'

export default function HomePage() {
  return (
    <div>
      <Suspense>
        <TrendingFilters />
      </Suspense>
      <Suspense>
        <MainContent />
      </Suspense>
    </div>
  )
}
