export const COUNTRIES = [
  { code: 'KR', name: '대한민국' },
  { code: 'US', name: '미국' },
  { code: 'JP', name: '일본' },
  { code: 'GB', name: '영국' },
  { code: 'DE', name: '독일' },
  { code: 'FR', name: '프랑스' },
  { code: 'CA', name: '캐나다' },
  { code: 'AU', name: '호주' },
  { code: 'IN', name: '인도' },
  { code: 'BR', name: '브라질' },
  { code: 'MX', name: '멕시코' },
  { code: 'TW', name: '대만' },
  { code: 'TH', name: '태국' },
  { code: 'SG', name: '싱가포르' },
  { code: 'PH', name: '필리핀' },
] as const

export type CountryCode = (typeof COUNTRIES)[number]['code']

export const EDUCATION_CATEGORY_ID = '27'

export const DEFAULT_COUNTRY: CountryCode = 'KR'

export const VIDEO_CATEGORY_LABELS: Record<string, string> = {
  '0': '전체',
  '1': '영화 & 애니메이션',
  '2': '자동차 & 차량',
  '10': '음악',
  '15': '동물',
  '17': '스포츠',
  '18': '짧은 영화',
  '19': '여행 & 이벤트',
  '20': '게임',
  '21': '비디오 블로그',
  '22': '사람 & 블로그',
  '23': '코미디',
  '24': '엔터테인먼트',
  '25': '뉴스 & 정치',
  '26': '노하우 & 스타일',
  '27': '교육',
  '28': '과학 & 기술',
  '29': '비영리 & 사회활동',
}
