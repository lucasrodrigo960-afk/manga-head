export type ShelfStatus = 'quero_ler' | 'lendo' | 'concluido' | 'pausado'

export type ThemeMode = 'light' | 'dark'

export type ViewMode = 'obra' | 'volume'

export type StoryCardKind = 'volume' | 'top4' | 'monthly'

export type StoryCardTheme = 'papel' | 'nanquim' | 'blur'

export interface MangaSeries {
  malId: number
  title: string
  titleEnglish?: string | null
  titleJapanese?: string | null
  coverUrl: string
  authors: string[]
  synopsis: string
  year: number | null
  status: string // PT-BR translated status
  totalVolumes: number | null
  malScore?: number | null
  genres: string[]
  type?: string
  synopsisLang?: 'pt' | 'en'
}

export interface VolumeLog {
  id: string // `${malId}:${volumeNumber}`
  malId: number
  volumeNumber: number
  isRead: boolean
  isFavorite: boolean
  rating: number | null // 0.5 to 5.0
  impression: string // max 280 chars
  containsSpoiler: boolean
  readDate: string | null // YYYY-MM-DD
  customCoverUrl: string | null
  updatedAt: string
}

export interface ShelfEntry {
  malId: number
  status: ShelfStatus
  overallRating: number | null // 0.5 to 5.0
  customTotalVolumes: number | null
  updatedAt: string
}

export interface ListItemRef {
  malId: number
  volumeNumber?: number | null // optional: specific volume or whole series
  note?: string
}

export interface VibeList {
  id: string
  title: string
  description: string
  vibeTags: string[]
  items: ListItemRef[]
  createdAt: string
  updatedAt: string
}

export interface TopFourSlot {
  malId: number
  volumeNumber?: number | null
  customCoverUrl?: string | null
}

export interface CurrentReadSpotlight {
  malId: number
  volumeNumber: number
  note?: string
}

export interface UserProfile {
  displayName: string
  username: string
  bio: string
  avatarUrl: string | null
  topFour: (TopFourSlot | null)[] // length 4
  currentRead: CurrentReadSpotlight | null
}

export interface AppState {
  profile: UserProfile
  seriesCache: Record<number, MangaSeries>
  shelfEntries: Record<number, ShelfEntry>
  volumeLogs: Record<string, VolumeLog>
  lists: VibeList[]
  theme: ThemeMode
}

export interface StoryCardRequest {
  kind: StoryCardKind
  malId?: number
  volumeNumber?: number
  monthKey?: string // YYYY-MM
}

export interface PublicImpression {
  id: string
  malId: number
  volumeNumber: number
  username: string
  displayName: string
  rating: number
  isFavorite: boolean
  impression: string
  containsSpoiler: boolean
  readDate: string
}

export const VIBE_TAG_SUGGESTIONS = [
  'Mangás curtos para ler num domingo',
  'Arte absurda em preto e branco',
  'Volumes que me fizeram chorar',
  'Para ler sem pressa',
  'Mistério de roer as unhas',
  'Clássicos atemporais',
  'Conforto em forma de papel',
  'Ficção científica filosófica',
] as const

export const SHELF_STATUS_LABELS: Record<ShelfStatus, string> = {
  quero_ler: 'Quero ler',
  lendo: 'Lendo',
  concluido: 'Concluído',
  pausado: 'Pausado',
}
