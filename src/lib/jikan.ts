import type { MangaSeries } from '../types'

const JIKAN_BASE = 'https://api.jikan.moe/v4'
const CACHE_KEY = 'manga_head_jikan_cache_v1'
const CACHE_TTL_MS = 1000 * 60 * 60 * 24 // 24 horas

interface JikanRawManga {
  mal_id: number
  title: string
  title_english?: string | null
  title_japanese?: string | null
  images?: {
    jpg?: { image_url?: string; large_image_url?: string }
    webp?: { image_url?: string; large_image_url?: string }
  }
  authors?: Array<{ name: string }>
  synopsis?: string | null
  published?: { prop?: { from?: { year?: number | null } } }
  status?: string | null
  volumes?: number | null
  score?: number | null
  genres?: Array<{ name: string }>
  demographics?: Array<{ name: string }>
  type?: string | null
}

interface CacheEnvelope<T> {
  ts: number
  data: T
}

export class JikanRateLimitError extends Error {
  retryAfterSeconds: number
  constructor(message: string, retryAfterSeconds = 3) {
    super(message)
    this.name = 'JikanRateLimitError'
    this.retryAfterSeconds = retryAfterSeconds
  }
}

const memoryCache = new Map<string, CacheEnvelope<unknown>>()

function readCache<T>(key: string): T | null {
  const mem = memoryCache.get(key)
  if (mem && Date.now() - mem.ts < CACHE_TTL_MS) {
    return mem.data as T
  }
  try {
    const raw = localStorage.getItem(CACHE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Record<string, CacheEnvelope<T>>
    const entry = parsed[key]
    if (entry && Date.now() - entry.ts < CACHE_TTL_MS) {
      memoryCache.set(key, entry)
      return entry.data
    }
  } catch {
    // ignore storage errors
  }
  return null
}

function writeCache<T>(key: string, data: T): void {
  const envelope: CacheEnvelope<T> = { ts: Date.now(), data }
  memoryCache.set(key, envelope)
  try {
    const raw = localStorage.getItem(CACHE_KEY)
    const parsed = raw ? (JSON.parse(raw) as Record<string, CacheEnvelope<unknown>>) : {}
    const keys = Object.keys(parsed)
    if (keys.length > 40) {
      keys
        .sort((a, b) => (parsed[a]?.ts ?? 0) - (parsed[b]?.ts ?? 0))
        .slice(0, 15)
        .forEach((k) => delete parsed[k])
    }
    parsed[key] = envelope
    localStorage.setItem(CACHE_KEY, JSON.stringify(parsed))
  } catch {
    // ignore quota errors
  }
}

const STATUS_MAP: Record<string, string> = {
  Publishing: 'Em publicação',
  Finished: 'Concluído',
  'On Hiatus': 'Em hiato',
  Discontinued: 'Descontinuado',
  'Not yet published': 'Ainda não publicado',
}

function normalizeAuthorName(raw: string): string {
  // MAL often returns "Urasawa, Naoki" -> "Naoki Urasawa"
  if (raw.includes(',')) {
    const [last, first] = raw.split(',').map((s) => s.trim())
    if (first && last) return `${first} ${last}`
  }
  return raw
}

export function mapJikanManga(raw: JikanRawManga): MangaSeries {
  const coverUrl =
    raw.images?.jpg?.large_image_url ||
    raw.images?.jpg?.image_url ||
    raw.images?.webp?.large_image_url ||
    raw.images?.webp?.image_url ||
    ''

  const authors = (raw.authors ?? []).map((a) => normalizeAuthorName(a.name))
  const genres = [
    ...(raw.genres ?? []).map((g) => g.name),
    ...(raw.demographics ?? []).map((d) => d.name),
  ]

  return {
    malId: raw.mal_id,
    title: raw.title,
    titleEnglish: raw.title_english ?? null,
    titleJapanese: raw.title_japanese ?? null,
    coverUrl,
    authors: authors.length > 0 ? authors : ['Autor não informado'],
    synopsis: (raw.synopsis ?? '')
      .replace(/\[Written by MAL Rewrite\]/gi, '')
      .trim(),
    year: raw.published?.prop?.from?.year ?? null,
    status: raw.status ? (STATUS_MAP[raw.status] ?? raw.status) : 'Em catálogo',
    totalVolumes: raw.volumes ?? null,
    malScore: raw.score ?? null,
    genres: Array.from(new Set(genres)),
    type: raw.type ?? 'Manga',
    synopsisLang: 'en',
  }
}

async function fetchJikanJson<T>(
  endpoint: string,
  signal?: AbortSignal,
  attempt = 0,
): Promise<T> {
  const response = await fetch(`${JIKAN_BASE}${endpoint}`, {
    signal,
    headers: { Accept: 'application/json' },
  })

  if (response.status === 429) {
    if (attempt < 1) {
      await new Promise((res) => setTimeout(res, 1100))
      return fetchJikanJson<T>(endpoint, signal, attempt + 1)
    }
    throw new JikanRateLimitError(
      'Limite temporário da Jikan API atingido. Aguarde alguns segundos e tente novamente.',
      4,
    )
  }

  if (!response.ok) {
    throw new Error(`Erro ao consultar catálogo (HTTP ${response.status}).`)
  }

  return (await response.json()) as T
}

export async function searchJikanManga(
  query: string,
  signal?: AbortSignal,
  limit = 16,
): Promise<MangaSeries[]> {
  const trimmed = query.trim()
  if (!trimmed) return []

  const cacheKey = `search:${limit}:${trimmed.toLowerCase()}`
  const cached = readCache<MangaSeries[]>(cacheKey)
  if (cached) return cached

  const params = new URLSearchParams({
    q: trimmed,
    limit: String(limit),
    sfw: 'true',
    type: 'manga',
  })

  const payload = await fetchJikanJson<{ data?: JikanRawManga[] }>(
    `/manga?${params.toString()}`,
    signal,
  )

  const results = (payload.data ?? [])
    .map(mapJikanManga)
    .filter((item) => Boolean(item.coverUrl))

  writeCache(cacheKey, results)
  return results
}

export async function fetchJikanMangaById(
  malId: number,
  signal?: AbortSignal,
): Promise<MangaSeries> {
  const cacheKey = `manga:${malId}`
  const cached = readCache<MangaSeries>(cacheKey)
  if (cached) return cached

  const payload = await fetchJikanJson<{ data?: JikanRawManga }>(
    `/manga/${malId}/full`,
    signal,
  )

  if (!payload.data) {
    throw new Error('Obra não encontrada no catálogo.')
  }

  const mapped = mapJikanManga(payload.data)
  writeCache(cacheKey, mapped)
  return mapped
}
