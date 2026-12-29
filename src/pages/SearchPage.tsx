import { useState, useEffect } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Search, AlertCircle, RotateCw, Plus, Sparkles } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { searchJikanManga, JikanRateLimitError } from '../lib/jikan'
import type { MangaSeries } from '../types'
import { SmartCover } from '../components/SmartCover'

const QUICK_SUGGESTIONS = [
  'Monster',
  'Vagabond',
  'One Piece',
  'Akira',
  'Berserk',
  'Dungeon Meshi',
  'Slam Dunk',
  'Chainsaw Man',
]

export function SearchPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const initialQuery = searchParams.get('q') ?? ''
  const { state, cacheSeries, openQuickLog } = useApp()

  const [query, setQuery] = useState(initialQuery)
  const [results, setResults] = useState<MangaSeries[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [retryTick, setRetryTick] = useState(0)

  // Atualiza URL de maneira discreta quando o usuário digita
  useEffect(() => {
    const trimmed = query.trim()
    if (trimmed) {
      setSearchParams({ q: trimmed }, { replace: true })
    } else if (searchParams.has('q')) {
      setSearchParams({}, { replace: true })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query])

  // Debounce de 500ms na Jikan API v4
  useEffect(() => {
    const trimmed = query.trim()
    if (!trimmed) {
      setResults([])
      setError(null)
      setLoading(false)
      return
    }

    const controller = new AbortController()
    const timer = window.setTimeout(async () => {
      setLoading(true)
      setError(null)
      try {
        const data = await searchJikanManga(trimmed, controller.signal, 16)
        setResults(data)
        cacheSeries(data)
      } catch (err) {
        if ((err as Error).name === 'AbortError') return
        if (err instanceof JikanRateLimitError) {
          setError(err.message)
        } else {
          setError(
            'Não foi possível conectar à Jikan API no momento. Verifique sua conexão ou tente novamente em instantes.',
          )
        }
      } finally {
        setLoading(false)
      }
    }, 500)

    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [query, retryTick, cacheSeries])

  const localCatalog = Object.values(state.seriesCache)
  const hasQuery = query.trim().length > 0
  const listToDisplay = hasQuery ? results : localCatalog

  return (
    <div className="space-y-6">
      <div className="space-y-1.5">
        <p className="font-mono-meta text-[11px] font-semibold uppercase tracking-widest text-[var(--accent)]">
          Catálogo Jikan API v4
        </p>
        <h1 className="text-2xl font-bold text-[var(--text-primary)] sm:text-3xl">
          Buscar mangás
        </h1>
        <p className="text-sm text-[var(--text-muted)]">
          Encontre obras reais em tempo real, abra os volumes e registre em segundos.
        </p>
      </div>

      {/* Campo de Busca */}
      <div className="relative">
        <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
        <input
          type="search"
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Digite o título (ex.: Akira, Pluto, Haikyuu, 20th Century Boys)..."
          className="w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] py-3.5 pl-11 pr-4 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] transition focus:border-[var(--accent)] focus:bg-[var(--bg-elevated)] focus:outline-none sm:text-base"
        />
      </div>

      {/* Sugestões rápidas */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="font-mono-meta mr-1 text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
          Sugestões:
        </span>
        {QUICK_SUGGESTIONS.map((term) => (
          <button
            key={term}
            type="button"
            onClick={() => setQuery(term)}
            className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
              query.toLowerCase() === term.toLowerCase()
                ? 'border-[var(--accent)] bg-[var(--accent)] text-[#FAF6EE]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--accent)]'
            }`}
          >
            {term}
          </button>
        ))}
      </div>

      {/* Aviso de erro / rate limit */}
      {error && (
        <div className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-[var(--heart)]/35 bg-[var(--heart)]/10 p-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--heart)]" />
            <div>
              <p className="text-xs font-semibold text-[var(--text-primary)]">
                Aviso da busca
              </p>
              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">{error}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setRetryTick((n) => n + 1)}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[var(--text-primary)] px-3.5 py-1.5 text-xs font-semibold text-[var(--bg-page)]"
          >
            <RotateCw className="h-3.5 w-3.5" />
            <span>Tentar novamente</span>
          </button>
        </div>
      )}

      {/* Título da seção */}
      <div className="flex items-center justify-between">
        <h2 className="font-mono-meta text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          {hasQuery
            ? loading
              ? 'Consultando arquivo...'
              : `Resultados para “${query.trim()}” (${results.length})`
            : 'Acervo em destaque'}
        </h2>
        {!hasQuery && (
          <span className="inline-flex items-center gap-1 font-mono-meta text-[10px] text-[var(--text-muted)]">
            <Sparkles className="h-3 w-3 text-[var(--accent)]" />
            <span>Cache local pronto</span>
          </span>
        )}
      </div>

      {/* Skeletons de carregamento */}
      {loading && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 sm:gap-4">
          {Array.from({ length: 8 }).map((_, idx) => (
            <div key={idx} className="editorial-panel rounded-xl p-3 space-y-2.5">
              <div className="skeleton-block aspect-[2/3] w-full rounded-[6px]" />
              <div className="skeleton-block h-4 w-4/5 rounded" />
              <div className="skeleton-block h-3 w-3/5 rounded" />
            </div>
          ))}
        </div>
      )}

      {/* Sem resultados */}
      {!loading && !error && hasQuery && results.length === 0 && (
        <div className="editorial-panel rounded-2xl p-10 text-center">
          <p className="font-display text-base font-semibold text-[var(--text-primary)]">
            Nenhum mangá encontrado
          </p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            Tente buscar pelo título original em japonês romanizado ou em inglês.
          </p>
        </div>
      )}

      {/* Grade de resultados */}
      {!loading && listToDisplay.length > 0 && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 sm:gap-4">
          {listToDisplay.map((manga) => (
            <article
              key={manga.malId}
              className="editorial-panel group flex flex-col rounded-xl p-2.5 transition hover:border-[var(--accent)] sm:p-3"
            >
              <Link to={`/manga/${manga.malId}`} className="block">
                <div className="relative">
                  <SmartCover
                    src={manga.coverUrl}
                    title={manga.title}
                    className="cover-frame w-full"
                  />
                  {manga.totalVolumes && (
                    <span className="font-mono-meta absolute top-2 left-2 rounded-[4px] bg-[#4A6FA5] px-1.5 py-0.5 text-[10px] font-semibold text-[#FAF6EE] shadow-sm">
                      {manga.totalVolumes} VOLS.
                    </span>
                  )}
                </div>

                <div className="mt-2.5 space-y-0.5">
                  <h3 className="truncate font-display text-sm font-bold text-[var(--text-primary)] group-hover:text-[var(--accent)]">
                    {manga.title}
                  </h3>
                  <p className="truncate text-[11px] text-[var(--text-muted)]">
                    {manga.authors.join(', ')}
                  </p>
                  <p className="font-mono-meta text-[10px] text-[var(--text-muted)]">
                    {manga.year ?? '—'} · {manga.status}
                  </p>
                </div>
              </Link>

              <div className="mt-2.5 flex items-center gap-1.5 pt-1">
                <button
                  type="button"
                  onClick={() => openQuickLog(manga.malId, 1, manga)}
                  className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-[var(--bg-subtle)] py-1.5 text-[11px] font-semibold text-[var(--text-primary)] transition hover:bg-[#4A6FA5] hover:text-[#FAF6EE]"
                >
                  <Plus className="h-3 w-3" />
                  <span>Registrar Vol.</span>
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  )
}
