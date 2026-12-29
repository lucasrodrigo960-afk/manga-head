import { useState, useEffect, useMemo } from 'react'
import { useParams, Link } from 'react-router-dom'
import {
  ArrowLeft,
  Check,
  Heart,
  Plus,
  Sparkles,
  Loader2,
  AlertCircle,
  BookOpen,
} from 'lucide-react'
import { useApp } from '../context/AppContext'
import { fetchJikanMangaById, JikanRateLimitError } from '../lib/jikan'
import { formatRating, formatVolumeBadge, pluralize } from '../lib/format'
import { SHELF_STATUS_LABELS, type ShelfStatus, type ViewMode } from '../types'
import { SmartCover } from '../components/SmartCover'
import { StarRating } from '../components/StarRating'

const PAGE_SIZE = 30

export function MangaDetailPage() {
  const { id } = useParams<{ id: string }>()
  const malId = Number(id)

  const {
    state,
    getSeries,
    cacheSeries,
    getVolumeLog,
    getEffectiveCover,
    getTotalVolumes,
    setShelfStatus,
    setOverallRating,
    setCustomTotalVolumes,
    openQuickLog,
    openStoryCard,
    showToast,
  } = useApp()

  const cached = Number.isFinite(malId) ? getSeries(malId) : undefined
  const [viewMode, setViewMode] = useState<ViewMode>('volume')
  const [loading, setLoading] = useState(!cached)
  const [error, setError] = useState<string | null>(null)
  const [rangePage, setRangePage] = useState(0)

  // Buscar dados completos na Jikan API v4 (mantendo cache imediato se já existir)
  useEffect(() => {
    if (!Number.isFinite(malId)) return
    const controller = new AbortController()
    let active = true

    async function load() {
      if (!cached) setLoading(true)
      setError(null)
      try {
        const fetched = await fetchJikanMangaById(malId, controller.signal)
        if (active) cacheSeries(fetched)
      } catch (err) {
        if ((err as Error).name === 'AbortError') return
        if (active && !cached) {
          setError(
            err instanceof JikanRateLimitError
              ? err.message
              : 'Não foi possível carregar os dados desta obra agora.',
          )
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    load()
    return () => {
      active = false
      controller.abort()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [malId])

  const series = cached
  const shelfEntry = state.shelfEntries[malId]
  const totalVolumes = getTotalVolumes(malId)

  const seriesLogs = useMemo(
    () => Object.values(state.volumeLogs).filter((l) => l.malId === malId),
    [state.volumeLogs, malId],
  )

  const readLogs = useMemo(() => seriesLogs.filter((l) => l.isRead), [seriesLogs])

  const avgVolumeRating = useMemo(() => {
    const rated = readLogs.filter((l) => l.rating !== null)
    if (rated.length === 0) return null
    return rated.reduce((s, l) => s + (l.rating ?? 0), 0) / rated.length
  }, [readLogs])

  const nextUnreadVolume = useMemo(() => {
    for (let v = 1; v <= totalVolumes; v++) {
      if (!getVolumeLog(malId, v)?.isRead) return v
    }
    return totalVolumes + 1
  }, [totalVolumes, malId, getVolumeLog])

  const handleAddManualVolume = () => {
    const nextTotal = totalVolumes + 1
    setCustomTotalVolumes(malId, nextTotal)
    showToast(`${formatVolumeBadge(nextTotal)} adicionado à grade.`)
    const targetPage = Math.floor((nextTotal - 1) / PAGE_SIZE)
    setRangePage(targetPage)
  }

  if (loading && !series) {
    return (
      <div className="space-y-6 py-4">
        <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
          <Loader2 className="h-4 w-4 animate-spin text-[var(--accent)]" />
          <span>Carregando ficha da obra...</span>
        </div>
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-[220px_1fr]">
          <div className="skeleton-block aspect-[2/3] w-full rounded-xl" />
          <div className="space-y-3">
            <div className="skeleton-block h-8 w-2/3 rounded" />
            <div className="skeleton-block h-4 w-1/3 rounded" />
            <div className="skeleton-block h-28 w-full rounded" />
          </div>
        </div>
      </div>
    )
  }

  if (!series) {
    return (
      <div className="editorial-panel rounded-2xl p-8 text-center space-y-3">
        <AlertCircle className="mx-auto h-7 w-7 text-[var(--heart)]" />
        <h1 className="text-lg font-bold">Obra não encontrada</h1>
        <p className="text-xs text-[var(--text-muted)]">
          {error ?? 'Volte para a busca e escolha um mangá no catálogo.'}
        </p>
        <Link
          to="/buscar"
          className="inline-flex items-center gap-1.5 rounded-full bg-[#4A6FA5] px-4 py-2 text-xs font-semibold text-[#FAF6EE]"
        >
          Ir para a busca
        </Link>
      </div>
    )
  }

  const pageCount = Math.ceil(totalVolumes / PAGE_SIZE)
  const startVol = rangePage * PAGE_SIZE + 1
  const endVol = Math.min(totalVolumes, (rangePage + 1) * PAGE_SIZE)
  const visibleVolumes = Array.from(
    { length: Math.max(0, endVol - startVol + 1) },
    (_, i) => startVol + i,
  )

  const progressPct = Math.min(100, Math.round((readLogs.length / Math.max(totalVolumes, 1)) * 100))

  return (
    <div className="space-y-6">
      {/* Navegação de volta */}
      <div className="flex items-center justify-between gap-2">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-muted)] transition hover:text-[var(--accent)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Voltar</span>
        </Link>

        <span className="font-mono-meta text-[11px] text-[var(--text-muted)]">
          CATÁLOGO #{series.malId}
        </span>
      </div>

      {/* Cabeçalho compacto da obra */}
      <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
        <div className="mx-auto w-36 shrink-0 sm:mx-0 sm:w-44">
          <SmartCover
            src={series.coverUrl}
            title={series.title}
            className="cover-frame w-full"
          />
        </div>

        <div className="flex-1 space-y-3 min-w-0 text-center sm:text-left">
          <div>
            <p className="font-mono-meta text-[11px] uppercase tracking-wider text-[var(--accent)]">
              {series.status}
              {series.year ? ` · ${series.year}` : ''}
              {series.totalVolumes ? ` · ${series.totalVolumes} vols.` : ' · Total aberto'}
            </p>
            <h1 className="mt-1 text-2xl font-bold text-[var(--text-primary)] sm:text-3xl">
              {series.title}
            </h1>
            {series.titleJapanese && (
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                {series.titleJapanese}
              </p>
            )}
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              {series.authors.join(', ')}
            </p>
          </div>

          {/* Barra de progresso de volumes */}
          <div className="mx-auto max-w-md space-y-1.5 sm:mx-0">
            <div className="flex items-center justify-between font-mono-meta text-[11px] text-[var(--text-muted)]">
              <span>
                {readLogs.length} de {totalVolumes} vols. lidos
              </span>
              <span>{progressPct}%</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
              <div
                className="h-full rounded-full bg-[#4A6FA5] transition-all"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          {/* Botões rápidos */}
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1 sm:justify-start">
            <button
              type="button"
              onClick={() => openQuickLog(malId, nextUnreadVolume)}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#4A6FA5] px-4 py-2 text-xs font-semibold text-[#FAF6EE] transition hover:bg-[#3B5B8A]"
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span>Registrar {formatVolumeBadge(nextUnreadVolume)}</span>
            </button>

            <button
              type="button"
              onClick={() =>
                openStoryCard({
                  kind: 'volume',
                  malId,
                  volumeNumber: readLogs[0]?.volumeNumber ?? 1,
                })
              }
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Gerar Card</span>
            </button>
          </div>
        </div>
      </div>

      {/* SELETOR EM DESTAQUE: Visão por Obra vs Visão por Volume */}
      <div className="flex justify-center pt-1">
        <div
          className="inline-flex w-full max-w-lg items-center rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] p-1 shadow-xs"
          role="tablist"
          aria-label="Alternar entre Visão por Obra e Visão por Volume"
        >
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'obra'}
            onClick={() => setViewMode('obra')}
            className={`flex-1 rounded-full py-2.5 text-sm font-semibold transition ${
              viewMode === 'obra'
                ? 'bg-[#4A6FA5] text-[#FAF6EE] shadow-sm'
                : 'text-[var(--text-primary)] hover:text-[var(--accent)]'
            }`}
          >
            Visão por Obra
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'volume'}
            onClick={() => setViewMode('volume')}
            className={`flex-1 rounded-full py-2.5 text-sm font-semibold transition ${
              viewMode === 'volume'
                ? 'bg-[#4A6FA5] text-[#FAF6EE] shadow-sm'
                : 'text-[var(--text-primary)] hover:text-[var(--accent)]'
            }`}
          >
            Visão por Volume
          </button>
        </div>
      </div>

      {/* 1. VISÃO POR OBRA */}
      {viewMode === 'obra' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="editorial-panel rounded-2xl p-5 md:col-span-2 space-y-4">
            <div>
              <h2 className="font-mono-meta text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Sinopse
                {series.synopsisLang === 'en' ? ' (original Jikan/MAL)' : ''}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                {series.synopsis || 'Sinopse ainda não disponível para esta obra.'}
              </p>
            </div>

            {series.genres.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {series.genres.map((genre) => (
                  <span
                    key={genre}
                    className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-1 font-mono-meta text-[11px] text-[var(--text-secondary)]"
                  >
                    {genre}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="editorial-panel rounded-2xl p-5 space-y-5">
            {/* Status na estante */}
            <div className="space-y-2">
              <p className="font-mono-meta text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Status na estante
              </p>
              <div className="grid grid-cols-2 gap-1.5">
                {(Object.keys(SHELF_STATUS_LABELS) as ShelfStatus[]).map((key) => {
                  const active = (shelfEntry?.status ?? 'quero_ler') === key
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => {
                        setShelfStatus(malId, key)
                        showToast(`Status alterado para "${SHELF_STATUS_LABELS[key]}".`)
                      }}
                      className={`rounded-xl border px-2.5 py-2 text-xs font-semibold transition ${
                        active
                          ? 'border-[var(--accent)] bg-[var(--accent)] text-[#FAF6EE]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:border-[var(--accent)]'
                      }`}
                    >
                      {SHELF_STATUS_LABELS[key]}
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Nota geral da série */}
            <div className="space-y-1.5">
              <p className="font-mono-meta text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Sua nota geral
              </p>
              <StarRating
                value={shelfEntry?.overallRating ?? null}
                onChange={(rating) => {
                  setOverallRating(malId, rating)
                  showToast(
                    rating !== null
                      ? `Nota geral ${formatRating(rating)} salva.`
                      : 'Nota geral removida.',
                  )
                }}
                size={22}
                showValue
              />
            </div>

            {/* Média calculada dos volumes */}
            <div className="border-t border-[var(--border-subtle)] pt-3 space-y-1">
              <p className="font-mono-meta text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                Média dos seus volumes
              </p>
              <p className="font-mono-meta text-lg font-bold text-[var(--text-primary)]">
                {avgVolumeRating !== null ? `${formatRating(avgVolumeRating)} / 5,0` : '—'}
              </p>
              <p className="text-[11px] text-[var(--text-muted)]">
                {pluralize(readLogs.length, 'volume lido', 'volumes lidos')} ·{' '}
                {series.malScore ? `MAL ${formatRating(series.malScore)}` : 'Sem nota global'}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* 2. VISÃO POR VOLUME */}
      {viewMode === 'volume' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[var(--text-primary)]">
                Grade de Volumes (Tankobon)
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                Clique em qualquer capa para marcar como lido, avaliar ou trocar a capa do volume.
              </p>
            </div>

            <button
              type="button"
              onClick={handleAddManualVolume}
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Adicionar volume</span>
            </button>
          </div>

          {/* Abas de faixa para séries longas */}
          {pageCount > 1 && (
            <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-1">
              {Array.from({ length: pageCount }).map((_, idx) => {
                const a = idx * PAGE_SIZE + 1
                const b = Math.min(totalVolumes, (idx + 1) * PAGE_SIZE)
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setRangePage(idx)}
                    className={`shrink-0 rounded-full border px-3 py-1 font-mono-meta text-[11px] font-medium transition ${
                      rangePage === idx
                        ? 'border-[var(--accent)] bg-[var(--accent)] text-[#FAF6EE]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--accent)]'
                    }`}
                  >
                    {a}–{b}
                  </button>
                )
              })}
            </div>
          )}

          <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 sm:gap-3.5">
            {visibleVolumes.map((vol) => {
              const log = getVolumeLog(malId, vol)
              const cover = getEffectiveCover(malId, vol)
              return (
                <button
                  key={vol}
                  type="button"
                  onClick={() => openQuickLog(malId, vol)}
                  className={`editorial-panel group relative flex flex-col rounded-xl p-2 text-left transition hover:border-[var(--accent)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                    log?.isRead ? 'border-[var(--accent)]/45' : ''
                  }`}
                >
                  <div className="relative">
                    <SmartCover
                      src={cover}
                      title={series.title}
                      volumeNumber={vol}
                      showVolumeBadge
                      isCustomCover={Boolean(log?.customCoverUrl)}
                      className={log?.isRead ? 'opacity-100' : 'opacity-90 group-hover:opacity-100'}
                    />
                    {log?.isRead && (
                      <span
                        title="Lido"
                        className="absolute top-2 right-2 inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#141416]/85 text-[#F4EFE6] shadow-sm"
                      >
                        <Check className="h-3 w-3" />
                      </span>
                    )}
                  </div>

                  <div className="mt-1.5 flex items-center justify-between gap-1 px-0.5">
                    <span className="font-mono-meta text-[10px] font-medium text-[var(--text-secondary)]">
                      {log?.rating !== null && log?.rating !== undefined
                        ? `★ ${formatRating(log.rating)}`
                        : log?.isRead
                          ? 'Lido'
                          : 'Abrir'}
                    </span>
                    {log?.isFavorite && (
                      <Heart
                        className="h-3 w-3 text-[var(--heart)]"
                        fill="currentColor"
                      />
                    )}
                  </div>
                </button>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
