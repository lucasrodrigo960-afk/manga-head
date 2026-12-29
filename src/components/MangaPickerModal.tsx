import { useState, useEffect, useRef } from 'react'
import { Search, X, AlertCircle, Loader2 } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { searchJikanManga, JikanRateLimitError } from '../lib/jikan'
import type { MangaSeries } from '../types'
import { SmartCover } from './SmartCover'

interface MangaPickerModalProps {
  title: string
  subtitle?: string
  showVolumeInput?: boolean
  defaultVolume?: number
  onPick: (series: MangaSeries, volumeNumber?: number) => void
  onClose: () => void
}

export function MangaPickerModal({
  title,
  subtitle,
  showVolumeInput = false,
  defaultVolume = 1,
  onPick,
  onClose,
}: MangaPickerModalProps) {
  const { state, cacheSeries } = useApp()
  const [query, setQuery] = useState('')
  const [volumeInput, setVolumeInput] = useState(String(defaultVolume))
  const [results, setResults] = useState<MangaSeries[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    inputRef.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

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
        const data = await searchJikanManga(trimmed, controller.signal, 10)
        setResults(data)
        cacheSeries(data)
      } catch (err) {
        if ((err as Error).name === 'AbortError') return
        if (err instanceof JikanRateLimitError) {
          setError(err.message)
        } else {
          setError('Não foi possível consultar a Jikan API agora. Tente novamente.')
        }
      } finally {
        setLoading(false)
      }
    }, 500)

    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [query, cacheSeries])

  const localList = Object.values(state.seriesCache).slice(0, 12)
  const displayList = query.trim() ? results : localList

  const parsedVol = Math.max(1, parseInt(volumeInput, 10) || 1)

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-[#141416]/65 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className="flex max-h-[88dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-2xl border border-[var(--border-strong)] bg-[var(--bg-page)] shadow-2xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3.5 sm:px-5">
          <div>
            <h2 className="text-base font-bold text-[var(--text-primary)]">{title}</h2>
            {subtitle && (
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar busca"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 sm:px-5 flex items-center gap-2.5">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              ref={inputRef}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar mangá na Jikan API (ex.: Vagabond, Akira)..."
              className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] py-2 pl-9 pr-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
            />
          </div>

          {showVolumeInput && (
            <label className="flex items-center gap-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2.5 py-2 shrink-0">
              <span className="font-mono-meta text-[11px] font-medium text-[var(--text-muted)]">
                VOL.
              </span>
              <input
                type="number"
                min={1}
                max={999}
                value={volumeInput}
                onChange={(e) => setVolumeInput(e.target.value)}
                className="w-12 bg-transparent font-mono-meta text-sm font-semibold text-[var(--text-primary)] focus:outline-none"
              />
            </label>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-3 sm:p-4">
          {!query.trim() && (
            <p className="font-mono-meta mb-2 px-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Do seu catálogo local
            </p>
          )}

          {loading && (
            <div className="flex items-center justify-center gap-2 py-8 text-xs text-[var(--text-muted)]">
              <Loader2 className="h-4 w-4 animate-spin text-[var(--accent)]" />
              <span>Buscando obras na Jikan API...</span>
            </div>
          )}

          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-[var(--heart)]/30 bg-[var(--heart)]/10 p-3 text-xs text-[var(--text-primary)]">
              <AlertCircle className="h-4 w-4 shrink-0 text-[var(--heart)] mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {!loading && !error && displayList.length === 0 && query.trim() && (
            <p className="py-10 text-center text-sm text-[var(--text-muted)]">
              Nenhum mangá encontrado para “{query}”.
            </p>
          )}

          {!loading && (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {displayList.map((item) => (
                <button
                  key={item.malId}
                  type="button"
                  onClick={() => onPick(item, showVolumeInput ? parsedVol : undefined)}
                  className="flex items-center gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2 text-left transition hover:border-[var(--accent)] hover:bg-[var(--bg-elevated)]"
                >
                  <div className="w-12 shrink-0">
                    <SmartCover src={item.coverUrl} title={item.title} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-display text-sm font-semibold text-[var(--text-primary)]">
                      {item.title}
                    </p>
                    <p className="truncate text-[11px] text-[var(--text-muted)]">
                      {item.authors.join(', ')}
                    </p>
                    <p className="font-mono-meta mt-0.5 text-[10px] text-[var(--accent)]">
                      {item.year ?? '—'} ·{' '}
                      {item.totalVolumes ? `${item.totalVolumes} vols.` : 'Em andamento'}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
