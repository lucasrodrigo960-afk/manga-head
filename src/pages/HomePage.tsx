import { useState, useMemo } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Search,
  Check,
  Heart,
  Sparkles,
  ArrowUpDown,
  ChevronRight,
  BookOpen,
} from 'lucide-react'
import { useApp } from '../context/AppContext'
import { COMMUNITY_IMPRESSIONS } from '../data/seed'
import {
  formatDateShortPT,
  formatMonthHeadingPT,
  formatRating,
  formatVolumeBadge,
  getCurrentMonthKey,
  pluralize,
  toMonthKey,
} from '../lib/format'
import { SHELF_STATUS_LABELS, type ViewMode } from '../types'
import { SmartCover } from '../components/SmartCover'
import { StarRating } from '../components/StarRating'
import { SpoilerText } from '../components/SpoilerText'

type SortKey = 'recentes' | 'nota' | 'favoritos' | 'titulo'

export function HomePage() {
  const {
    state,
    getSeries,
    getEffectiveCover,
    getTotalVolumes,
    openQuickLog,
    openStoryCard,
  } = useApp()
  const navigate = useNavigate()

  const [viewMode, setViewMode] = useState<ViewMode>('volume')
  const [sortBy, setSortBy] = useState<SortKey>('recentes')
  const [searchText, setSearchText] = useState('')

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const q = searchText.trim()
    navigate(q ? `/buscar?q=${encodeURIComponent(q)}` : '/buscar')
  }

  // Lista de volumes catalogados / registrados
  const volumeItems = useMemo(() => {
    const q = searchText.trim().toLowerCase()
    const list = Object.values(state.volumeLogs)
      .map((log) => ({ log, series: getSeries(log.malId) }))
      .filter((item): item is { log: typeof item.log; series: NonNullable<typeof item.series> } =>
        Boolean(item.series),
      )
      .filter(({ series, log }) => {
        if (!q) return true
        return (
          series.title.toLowerCase().includes(q) ||
          series.authors.some((a) => a.toLowerCase().includes(q)) ||
          `vol ${log.volumeNumber}`.includes(q) ||
          `vol. ${String(log.volumeNumber).padStart(2, '0')}`.includes(q)
        )
      })

    if (sortBy === 'nota') {
      list.sort((a, b) => (b.log.rating ?? 0) - (a.log.rating ?? 0))
    } else if (sortBy === 'favoritos') {
      list.sort(
        (a, b) =>
          Number(b.log.isFavorite) - Number(a.log.isFavorite) ||
          (b.log.rating ?? 0) - (a.log.rating ?? 0),
      )
    } else if (sortBy === 'titulo') {
      list.sort((a, b) => a.series.title.localeCompare(b.series.title, 'pt-BR'))
    } else {
      list.sort((a, b) =>
        (b.log.readDate ?? b.log.updatedAt).localeCompare(a.log.readDate ?? a.log.updatedAt),
      )
    }

    return list
  }, [state.volumeLogs, getSeries, sortBy, searchText])

  // Lista de obras (séries)
  const seriesItems = useMemo(() => {
    const q = searchText.trim().toLowerCase()
    const allLogs = Object.values(state.volumeLogs)
    const ids = new Set<number>([
      ...Object.keys(state.shelfEntries).map(Number),
      ...allLogs.map((l) => l.malId),
    ])

    const list = Array.from(ids)
      .map((malId) => {
        const series = getSeries(malId)
        if (!series) return null
        const entry = state.shelfEntries[malId]
        const logs = allLogs.filter((l) => l.malId === malId && l.isRead)
        const rated = logs.filter((l) => l.rating !== null)
        const avg =
          rated.length > 0
            ? rated.reduce((sum, l) => sum + (l.rating ?? 0), 0) / rated.length
            : entry?.overallRating ?? null
        const hasFavorite = allLogs.some((l) => l.malId === malId && l.isFavorite)
        return {
          series,
          status: entry?.status ?? 'quero_ler',
          readCount: logs.length,
          totalVolumes: getTotalVolumes(malId),
          avgRating: avg,
          hasFavorite,
          updatedAt: entry?.updatedAt ?? '',
        }
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x))
      .filter(({ series }) => {
        if (!q) return true
        return (
          series.title.toLowerCase().includes(q) ||
          series.authors.some((a) => a.toLowerCase().includes(q))
        )
      })

    if (sortBy === 'nota') {
      list.sort((a, b) => (b.avgRating ?? 0) - (a.avgRating ?? 0))
    } else if (sortBy === 'favoritos') {
      list.sort(
        (a, b) =>
          Number(b.hasFavorite) - Number(a.hasFavorite) ||
          (b.avgRating ?? 0) - (a.avgRating ?? 0),
      )
    } else if (sortBy === 'titulo') {
      list.sort((a, b) => a.series.title.localeCompare(b.series.title, 'pt-BR'))
    } else {
      list.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    }

    return list
  }, [state.shelfEntries, state.volumeLogs, getSeries, getTotalVolumes, sortBy, searchText])

  // Resumo discreto do mês atual para CTA da Retrospectiva
  const currentMonthKey = getCurrentMonthKey()
  const monthReadCount = useMemo(
    () =>
      Object.values(state.volumeLogs).filter(
        (l) => l.isRead && toMonthKey(l.readDate) === currentMonthKey,
      ).length,
    [state.volumeLogs, currentMonthKey],
  )

  return (
    <div className="space-y-6">
      {/* Barra de Busca Inline (inspirada no mockup) */}
      <form onSubmit={handleSearchSubmit} className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
        <input
          type="search"
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
          placeholder="Buscar mangá, volumes, autores..."
          className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] py-3 pl-10 pr-24 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] transition focus:border-[var(--accent)] focus:bg-[var(--bg-elevated)] focus:outline-none"
        />
        <button
          type="submit"
          className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg bg-[var(--bg-subtle)] px-2.5 py-1.5 font-mono-meta text-[11px] font-medium text-[var(--text-secondary)] transition hover:bg-[var(--accent)] hover:text-[#FAF6EE]"
        >
          API →
        </button>
      </form>

      {/* Seletor em destaque: Obra vs Volume (fiel ao mockup) */}
      <div className="flex justify-center">
        <div
          className="inline-flex w-full max-w-md items-center rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] p-1 shadow-xs"
          role="tablist"
          aria-label="Alternar entre visão por Obra e por Volume"
        >
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'obra'}
            onClick={() => setViewMode('obra')}
            className={`flex-1 rounded-full py-2 text-sm font-semibold transition ${
              viewMode === 'obra'
                ? 'bg-[#4A6FA5] text-[#FAF6EE] shadow-sm'
                : 'text-[var(--text-primary)] hover:text-[var(--accent)]'
            }`}
          >
            Obra
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'volume'}
            onClick={() => setViewMode('volume')}
            className={`flex-1 rounded-full py-2 text-sm font-semibold transition ${
              viewMode === 'volume'
                ? 'bg-[#4A6FA5] text-[#FAF6EE] shadow-sm'
                : 'text-[var(--text-primary)] hover:text-[var(--accent)]'
            }`}
          >
            Volume
          </button>
        </div>
      </div>

      {/* Cabeçalho da estante + Ordenação */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[var(--text-primary)] sm:text-base">
            {viewMode === 'volume' ? 'Todos os volumes' : 'Obras na estante'}
          </h1>
          <p className="font-mono-meta text-[11px] text-[var(--text-muted)]">
            {viewMode === 'volume'
              ? pluralize(volumeItems.length, 'registro', 'registros')
              : pluralize(seriesItems.length, 'obra', 'obras')}
          </p>
        </div>

        <label className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs text-[var(--text-secondary)]">
          <ArrowUpDown className="h-3.5 w-3.5 text-[var(--text-muted)]" />
          <span className="hidden sm:inline">Ordenar:</span>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortKey)}
            className="bg-transparent font-medium text-[var(--text-primary)] focus:outline-none"
          >
            <option value="recentes">Mais recentes</option>
            <option value="nota">Maior nota</option>
            <option value="favoritos">Favoritos</option>
            <option value="titulo">Título (A–Z)</option>
          </select>
        </label>
      </div>

      {/* Grade de Volumes (Capa-First) */}
      {viewMode === 'volume' && (
        <>
          {volumeItems.length === 0 ? (
            <div className="editorial-panel rounded-2xl p-8 text-center">
              <BookOpen className="mx-auto h-7 w-7 text-[var(--accent)] opacity-80" />
              <p className="mt-2 font-display text-base font-semibold">
                Nenhum volume encontrado
              </p>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                Busque um mangá na Jikan API para começar a catalogar seus volumes.
              </p>
              <Link
                to="/buscar"
                className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#4A6FA5] px-4 py-2 text-xs font-semibold text-[#FAF6EE]"
              >
                Buscar mangás
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 sm:gap-4">
              {volumeItems.map(({ log, series }) => (
                <button
                  key={log.id}
                  type="button"
                  onClick={() => openQuickLog(series.malId, log.volumeNumber)}
                  className="editorial-panel group flex flex-col rounded-xl p-2.5 text-left transition hover:border-[var(--accent)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] sm:p-3"
                >
                  <SmartCover
                    src={getEffectiveCover(series.malId, log.volumeNumber)}
                    title={series.title}
                    volumeNumber={log.volumeNumber}
                    showVolumeBadge
                    isCustomCover={Boolean(log.customCoverUrl)}
                    className="cover-frame w-full"
                  />

                  <div className="mt-2.5 flex-1 space-y-1">
                    <p className="truncate font-mono-meta text-[11px] font-semibold uppercase tracking-wide text-[var(--text-primary)] group-hover:text-[var(--accent)]">
                      {formatVolumeBadge(log.volumeNumber)} • {series.title}
                    </p>

                    <div className="flex items-center justify-between gap-1">
                      <StarRating
                        value={log.rating}
                        readOnly
                        size={13}
                        showValue={log.rating !== null}
                      />
                      {log.isFavorite && (
                        <Heart
                          className="h-3.5 w-3.5 shrink-0 text-[var(--heart)]"
                          fill="currentColor"
                        />
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-1 pt-0.5 text-[11px] text-[var(--text-muted)]">
                      <span className="inline-flex items-center gap-1 truncate">
                        {log.isRead ? (
                          <>
                            <Check className="h-3 w-3 shrink-0 text-[var(--accent)]" />
                            <span>Lido e registrado</span>
                          </>
                        ) : log.isFavorite ? (
                          <>
                            <Heart className="h-3 w-3 shrink-0" />
                            <span>Na lista</span>
                          </>
                        ) : (
                          <span>Não concluído</span>
                        )}
                      </span>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </>
      )}

      {/* Grade de Obras (Séries) */}
      {viewMode === 'obra' && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 sm:gap-4">
          {seriesItems.map(({ series, status, readCount, totalVolumes, avgRating, hasFavorite }) => {
            const pct = Math.min(100, Math.round((readCount / Math.max(totalVolumes, 1)) * 100))
            return (
              <Link
                key={series.malId}
                to={`/manga/${series.malId}`}
                className="editorial-panel group flex flex-col rounded-xl p-2.5 text-left transition hover:border-[var(--accent)] sm:p-3"
              >
                <div className="relative">
                  <SmartCover
                    src={series.coverUrl}
                    title={series.title}
                    className="cover-frame w-full"
                  />
                  <span className="font-mono-meta absolute top-2 left-2 rounded-[4px] bg-[#141416]/80 px-1.5 py-0.5 text-[10px] font-medium text-[#F4EFE6] backdrop-blur-sm">
                    {SHELF_STATUS_LABELS[status]}
                  </span>
                </div>

                <div className="mt-2.5 flex-1 space-y-1.5">
                  <div>
                    <h2 className="truncate font-display text-sm font-bold text-[var(--text-primary)] group-hover:text-[var(--accent)]">
                      {series.title}
                    </h2>
                    <p className="truncate text-[11px] text-[var(--text-muted)]">
                      {series.authors.join(', ')}
                    </p>
                  </div>

                  <div className="flex items-center justify-between">
                    <StarRating value={avgRating} readOnly size={13} showValue={avgRating !== null} />
                    {hasFavorite && (
                      <Heart
                        className="h-3.5 w-3.5 text-[var(--heart)]"
                        fill="currentColor"
                      />
                    )}
                  </div>

                  <div className="space-y-1 pt-0.5">
                    <div className="h-1 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                      <div
                        className="h-full rounded-full bg-[#4A6FA5] transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <p className="font-mono-meta text-[10px] text-[var(--text-muted)]">
                      {readCount}/{totalVolumes} vols. lidos
                    </p>
                  </div>
                </div>
              </Link>
            )
          })}
        </div>
      )}

      {/* Chamada compacta de Retrospectiva Mensal -> Stories 9:16 */}
      <section className="editorial-panel flex flex-col items-start justify-between gap-4 rounded-2xl p-4 sm:flex-row sm:items-center sm:p-5">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 font-mono-meta text-[11px] font-semibold uppercase tracking-wider text-[var(--accent)]">
            <Sparkles className="h-3.5 w-3.5" />
            <span>{formatMonthHeadingPT(currentMonthKey)}</span>
          </div>
          <h2 className="text-lg font-bold text-[var(--text-primary)]">
            {pluralize(monthReadCount, 'volume lido', 'volumes lidos')} neste mês
          </h2>
          <p className="text-xs text-[var(--text-muted)]">
            Transforme sua estante em um card editorial 9:16 pronto para os Stories.
          </p>
        </div>

        <button
          type="button"
          onClick={() => openStoryCard({ kind: 'monthly', monthKey: currentMonthKey })}
          className="inline-flex shrink-0 items-center gap-2 rounded-full bg-[var(--text-primary)] px-4 py-2.5 text-xs font-semibold text-[var(--bg-page)] transition hover:opacity-90"
        >
          <Sparkles className="h-3.5 w-3.5" />
          <span>Gerar retrospectiva 9:16</span>
        </button>
      </section>

      {/* Impressões curtas recentes (destaque editorial com anti-spoiler) */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[var(--text-primary)]">
            Impressões curtas
          </h2>
          <Link
            to="/perfil"
            className="inline-flex items-center gap-0.5 text-xs font-medium text-[var(--accent)] hover:underline"
          >
            <span>Ver diário</span>
            <ChevronRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {COMMUNITY_IMPRESSIONS.map((item) => {
            const s = getSeries(item.malId)
            if (!s) return null
            return (
              <div
                key={item.id}
                className="editorial-panel flex flex-col justify-between gap-3 rounded-xl p-3.5"
              >
                <div className="space-y-2">
                  <div className="flex items-start gap-2.5">
                    <button
                      type="button"
                      onClick={() => openQuickLog(item.malId, item.volumeNumber)}
                      className="w-11 shrink-0"
                    >
                      <SmartCover src={s.coverUrl} title={s.title} />
                    </button>
                    <div className="min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => openQuickLog(item.malId, item.volumeNumber)}
                        className="block truncate font-mono-meta text-[11px] font-semibold text-[var(--accent)] hover:underline"
                      >
                        {formatVolumeBadge(item.volumeNumber)} · {s.title}
                      </button>
                      <div className="mt-0.5 flex items-center gap-1.5">
                        <StarRating value={item.rating} readOnly size={12} />
                        <span className="font-mono-meta text-[10px] text-[var(--text-muted)]">
                          {formatRating(item.rating)}
                        </span>
                      </div>
                      <p className="mt-0.5 font-mono-meta text-[10px] text-[var(--text-muted)]">
                        @{item.username} · {formatDateShortPT(item.readDate)}
                      </p>
                    </div>
                  </div>

                  <SpoilerText
                    text={item.impression}
                    containsSpoiler={item.containsSpoiler}
                    className="text-xs"
                    compact
                  />
                </div>
              </div>
            )
          })}
        </div>
      </section>
    </div>
  )
}
