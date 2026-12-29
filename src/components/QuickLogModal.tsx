import { useState, useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import {
  X,
  Check,
  Heart,
  Sparkles,
  AlertTriangle,
  Calendar,
  ChevronLeft,
  ChevronRight,
  ImagePlus,
  Link2,
  RotateCcw,
  Trash2,
  ListPlus,
  ExternalLink,
} from 'lucide-react'
import { useApp } from '../context/AppContext'
import { COMMUNITY_IMPRESSIONS } from '../data/seed'
import { formatRating, formatVolumeBadge, todayISO } from '../lib/format'
import { compressImageFileToDataUrl } from '../lib/imageUtils'
import { StarRating } from './StarRating'
import { SmartCover } from './SmartCover'
import { SpoilerText } from './SpoilerText'

const MAX_IMPRESSION = 280

export function QuickLogModal() {
  const {
    state,
    quickLogTarget,
    closeQuickLog,
    openQuickLog,
    getSeries,
    getVolumeLog,
    getEffectiveCover,
    getTotalVolumes,
    upsertVolumeLog,
    deleteVolumeLog,
    addItemToList,
    openStoryCard,
    showToast,
  } = useApp()

  const [showCoverEditor, setShowCoverEditor] = useState(false)
  const [coverUrlInput, setCoverUrlInput] = useState('')
  const [showListMenu, setShowListMenu] = useState(false)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const malId = quickLogTarget?.malId ?? null
  const volumeNumber = quickLogTarget?.volumeNumber ?? 1

  const series = malId ? getSeries(malId) : undefined
  const log = malId ? getVolumeLog(malId, volumeNumber) : undefined

  const [impressionDraft, setImpressionDraft] = useState('')
  const [dateDraft, setDateDraft] = useState(todayISO())
  const [isRead, setIsRead] = useState(false)
  const [isFavorite, setIsFavorite] = useState(false)
  const [rating, setRating] = useState<number | null>(null)
  const [containsSpoiler, setContainsSpoiler] = useState(false)

  useEffect(() => {
    if (!quickLogTarget) return
    const existing = getVolumeLog(quickLogTarget.malId, quickLogTarget.volumeNumber)
    setIsRead(existing?.isRead ?? false)
    setIsFavorite(existing?.isFavorite ?? false)
    setRating(existing?.rating ?? null)
    setImpressionDraft(existing?.impression ?? '')
    setContainsSpoiler(existing?.containsSpoiler ?? false)
    setDateDraft(existing?.readDate ?? todayISO())
    setCoverUrlInput(existing?.customCoverUrl ?? '')
    setShowCoverEditor(false)
    setShowListMenu(false)
  }, [quickLogTarget, getVolumeLog])

  // Fechar com Escape
  useEffect(() => {
    if (!quickLogTarget) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeQuickLog()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [quickLogTarget, closeQuickLog])

  if (!quickLogTarget || !malId || !series) return null

  const totalVolumes = getTotalVolumes(malId)
  const effectiveCover = getEffectiveCover(malId, volumeNumber)
  const hasCustomCover = Boolean(log?.customCoverUrl)

  const communityMatches = COMMUNITY_IMPRESSIONS.filter(
    (c) => c.malId === malId && c.volumeNumber === volumeNumber,
  )

  const persist = (patch: Parameters<typeof upsertVolumeLog>[2], toastMsg?: string) => {
    upsertVolumeLog(malId, volumeNumber, patch)
    if (toastMsg) showToast(toastMsg)
  }

  const handleToggleRead = () => {
    const next = !isRead
    setIsRead(next)
    const nextDate = next ? dateDraft || todayISO() : null
    if (next && !dateDraft) setDateDraft(todayISO())
    persist(
      { isRead: next, readDate: nextDate, rating, isFavorite, impression: impressionDraft, containsSpoiler },
      next ? `${formatVolumeBadge(volumeNumber)} marcado como lido.` : 'Marcado como não lido.',
    )
  }

  const handleToggleFavorite = () => {
    const next = !isFavorite
    setIsFavorite(next)
    persist(
      { isFavorite: next },
      next ? 'Adicionado aos favoritos.' : 'Removido dos favoritos.',
    )
  }

  const handleRatingChange = (next: number | null) => {
    setRating(next)
    // Auto-marca como lido quando o usuário dá nota (zero fricção!)
    const autoRead = next !== null ? true : isRead
    const nextDate = autoRead ? dateDraft || todayISO() : null
    if (autoRead && !isRead) setIsRead(true)
    persist(
      { rating: next, isRead: autoRead, readDate: nextDate },
      next !== null ? `Nota ${formatRating(next)} salva.` : 'Nota removida.',
    )
  }

  const handleDateChange = (nextDate: string) => {
    setDateDraft(nextDate)
    if (isRead) {
      persist({ readDate: nextDate })
    }
  }

  const handleToggleSpoiler = () => {
    const next = !containsSpoiler
    setContainsSpoiler(next)
    persist({ containsSpoiler: next })
  }

  const handleSaveImpression = () => {
    persist(
      {
        impression: impressionDraft.trim(),
        containsSpoiler,
        isRead,
        isFavorite,
        rating,
        readDate: isRead ? dateDraft || todayISO() : null,
      },
      'Impressão salva no seu arquivo.',
    )
  }

  const handleGenerateCard = () => {
    // Salva tudo antes de abrir o gerador de card
    upsertVolumeLog(malId, volumeNumber, {
      isRead,
      isFavorite,
      rating,
      impression: impressionDraft.trim(),
      containsSpoiler,
      readDate: isRead ? dateDraft || todayISO() : dateDraft || todayISO(),
    })
    openStoryCard({ kind: 'volume', malId, volumeNumber })
  }

  const handleApplyCoverUrl = () => {
    const cleaned = coverUrlInput.trim()
    if (!cleaned) return
    persist({ customCoverUrl: cleaned }, 'Capa personalizada aplicada!')
    setShowCoverEditor(false)
  }

  const handleUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const dataUrl = await compressImageFileToDataUrl(file)
      setCoverUrlInput(dataUrl)
      persist({ customCoverUrl: dataUrl }, 'Capa enviada e salva!')
      setShowCoverEditor(false)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao enviar imagem.', 'error')
    }
    e.target.value = ''
  }

  const handleRestoreCover = () => {
    setCoverUrlInput('')
    persist({ customCoverUrl: null }, 'Capa padrão da obra restaurada.')
    setShowCoverEditor(false)
  }

  const handleRemoveEntry = () => {
    deleteVolumeLog(malId, volumeNumber)
    showToast('Registro do volume removido.', 'info')
    closeQuickLog()
  }

  const handleJumpVolume = (nextVol: number) => {
    if (nextVol < 1) return
    openQuickLog(malId, nextVol)
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#141416]/65 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={closeQuickLog}
      role="dialog"
      aria-modal="true"
      aria-label={`${series.title} — ${formatVolumeBadge(volumeNumber)}`}
    >
      <div
        className="relative flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl border border-[var(--border-strong)] bg-[var(--bg-page)] shadow-2xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabeçalho */}
        <div className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 sm:px-5">
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-mono-meta rounded-[4px] bg-[#4A6FA5] px-2 py-0.5 text-[11px] font-semibold tracking-wider text-[#FAF6EE]">
              {formatVolumeBadge(volumeNumber)}
            </span>
            <Link
              to={`/manga/${malId}`}
              onClick={closeQuickLog}
              className="truncate font-display text-sm font-semibold text-[var(--text-primary)] hover:text-[var(--accent)] inline-flex items-center gap-1"
            >
              <span className="truncate">{series.title}</span>
              <ExternalLink className="h-3 w-3 shrink-0 opacity-60" />
            </Link>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => handleJumpVolume(volumeNumber - 1)}
              disabled={volumeNumber <= 1}
              aria-label="Volume anterior"
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-subtle)] text-[var(--text-secondary)] transition hover:border-[var(--accent)] disabled:opacity-35"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => handleJumpVolume(volumeNumber + 1)}
              aria-label="Próximo volume"
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-subtle)] text-[var(--text-secondary)] transition hover:border-[var(--accent)]"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={closeQuickLog}
              aria-label="Fechar"
              className="ml-1 inline-flex h-8 w-8 items-center justify-center rounded-full text-[var(--text-muted)] transition hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Corpo rolável */}
        <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-5 sm:py-5 space-y-5">
          {/* Topo: Capa + Detalhes + Editor de Capa */}
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
            <div className="mx-auto w-32 shrink-0 sm:mx-0 sm:w-36">
              <SmartCover
                src={effectiveCover}
                title={series.title}
                volumeNumber={volumeNumber}
                showVolumeBadge
                isCustomCover={hasCustomCover}
                className="cover-frame"
              />
              <button
                type="button"
                onClick={() => setShowCoverEditor((v) => !v)}
                className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1.5 text-[11px] font-medium text-[var(--text-secondary)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
              >
                <ImagePlus className="h-3.5 w-3.5" />
                <span>{showCoverEditor ? 'Fechar editor' : 'Trocar capa'}</span>
              </button>
            </div>

            <div className="flex-1 space-y-3 min-w-0">
              <div>
                <p className="font-mono-meta text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                  {series.authors.join(', ')}
                  {series.year ? ` · ${series.year}` : ''}
                  {totalVolumes ? ` · ${totalVolumes} vols.` : ''}
                </p>
                <h2 className="mt-0.5 text-xl font-bold text-[var(--text-primary)] sm:text-2xl">
                  {series.title}
                </h2>
                <p className="font-mono-meta text-xs text-[var(--accent)]">
                  Volume {volumeNumber}
                  {totalVolumes ? ` de ${totalVolumes}` : ''}
                </p>
              </div>

              {showCoverEditor && (
                <div className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-3 space-y-2.5">
                  <p className="text-xs font-medium text-[var(--text-primary)]">
                    Personalizar capa deste volume (tankobon)
                  </p>
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <Link2 className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
                      <input
                        type="url"
                        value={coverUrlInput}
                        onChange={(e) => setCoverUrlInput(e.target.value)}
                        placeholder="Cole o link da capa (https://...)"
                        className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] py-1.5 pl-8 pr-2.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleApplyCoverUrl}
                      className="rounded-lg bg-[var(--accent)] px-3 py-1.5 text-xs font-semibold text-[#FAF6EE] hover:bg-[var(--accent-hover)]"
                    >
                      Aplicar
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleUploadFile}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--text-primary)] hover:border-[var(--accent)]"
                    >
                      <ImagePlus className="h-3.5 w-3.5 text-[var(--accent)]" />
                      <span>Enviar imagem do dispositivo</span>
                    </button>
                    {hasCustomCover && (
                      <button
                        type="button"
                        onClick={handleRestoreCover}
                        className="inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                      >
                        <RotateCcw className="h-3 w-3" />
                        <span>Usar capa padrão</span>
                      </button>
                    )}
                  </div>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    Dica: enviar uma imagem garante exportação perfeita no Card 9:16 sem bloqueio de CORS.
                  </p>
                </div>
              )}

              {/* Data editável + Adicionar à lista */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {isRead && (
                  <label className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs text-[var(--text-secondary)]">
                    <Calendar className="h-3.5 w-3.5 text-[var(--accent)]" />
                    <span className="font-mono-meta text-[11px]">Lido em</span>
                    <input
                      type="date"
                      value={dateDraft}
                      onChange={(e) => handleDateChange(e.target.value)}
                      className="bg-transparent font-mono-meta text-[11px] font-medium text-[var(--text-primary)] focus:outline-none"
                    />
                  </label>
                )}

                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setShowListMenu((v) => !v)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
                  >
                    <ListPlus className="h-3.5 w-3.5" />
                    <span>Adicionar à lista</span>
                  </button>

                  {showListMenu && (
                    <div className="absolute left-0 top-full z-20 mt-1.5 w-56 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] p-1.5 shadow-xl">
                      {state.lists.length === 0 ? (
                        <p className="px-2.5 py-2 text-xs text-[var(--text-muted)]">
                          Crie uma lista em /listas primeiro.
                        </p>
                      ) : (
                        state.lists.map((list) => (
                          <button
                            key={list.id}
                            type="button"
                            onClick={() => {
                              addItemToList(list.id, { malId, volumeNumber })
                              showToast(`Adicionado em "${list.title}".`)
                              setShowListMenu(false)
                            }}
                            className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs text-[var(--text-primary)] transition hover:bg-[var(--accent-soft)] hover:text-[var(--accent)]"
                          >
                            <span className="truncate">{list.title}</span>
                            <span className="font-mono-meta ml-2 text-[10px] text-[var(--text-muted)]">
                              {list.items.length}
                            </span>
                          </button>
                        ))
                      )}
                    </div>
                  )}
                </div>

                {log && (
                  <button
                    type="button"
                    onClick={handleRemoveEntry}
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-[11px] text-[var(--text-muted)] transition hover:text-[var(--heart)]"
                    title="Remover registro deste volume"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Limpar</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Barra Fixa de Registro Rápido (4 ações diretas) */}
          <div className="rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-2">
                {/* 1. Lido */}
                <button
                  type="button"
                  onClick={handleToggleRead}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-semibold transition active:scale-95 ${
                    isRead
                      ? 'border-[var(--accent)] bg-[var(--accent)] text-[#FAF6EE]'
                      : 'border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:border-[var(--accent)]'
                  }`}
                >
                  <Check className="h-3.5 w-3.5" />
                  <span>{isRead ? 'Lido' : 'Marcar lido'}</span>
                </button>

                {/* 2. Favorito */}
                <button
                  type="button"
                  onClick={handleToggleFavorite}
                  aria-label={isFavorite ? 'Desfavoritar volume' : 'Favoritar volume'}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-semibold transition active:scale-95 ${
                    isFavorite
                      ? 'border-[var(--heart)] bg-[var(--heart)]/12 text-[var(--heart)]'
                      : 'border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:border-[var(--heart)]'
                  }`}
                >
                  <Heart
                    className="h-3.5 w-3.5"
                    fill={isFavorite ? 'currentColor' : 'none'}
                  />
                  <span>Favorito</span>
                </button>
              </div>

              {/* 3. Nota 0,5 a 5 estrelas */}
              <div className="flex items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1.5">
                <StarRating
                  value={rating}
                  onChange={handleRatingChange}
                  size={20}
                  showValue
                />
              </div>
            </div>

            {/* 4. Impressão curta (280 chars) + anti-spoiler */}
            <div className="space-y-2">
              <textarea
                value={impressionDraft}
                maxLength={MAX_IMPRESSION}
                rows={3}
                onChange={(e) => setImpressionDraft(e.target.value)}
                onBlur={() => {
                  if (impressionDraft !== (log?.impression ?? '')) {
                    persist({ impression: impressionDraft.trim() })
                  }
                }}
                placeholder="Uma frase marcante ou impressão rápida sobre este volume..."
                className="w-full resize-none rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
              />

              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={handleToggleSpoiler}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                    containsSpoiler
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                      : 'border-[var(--border-subtle)] text-[var(--text-muted)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <AlertTriangle className="h-3 w-3" />
                  <span>{containsSpoiler ? 'Contém spoiler (ativo)' : 'Contém spoiler'}</span>
                </button>

                <div className="flex items-center gap-3">
                  <span
                    className={`font-mono-meta text-[11px] ${
                      impressionDraft.length >= MAX_IMPRESSION - 20
                        ? 'text-[var(--heart)]'
                        : 'text-[var(--text-muted)]'
                    }`}
                  >
                    {impressionDraft.length}/{MAX_IMPRESSION}
                  </span>
                  <button
                    type="button"
                    onClick={handleSaveImpression}
                    className="rounded-full bg-[var(--text-primary)] px-3.5 py-1.5 text-xs font-semibold text-[var(--bg-page)] transition hover:opacity-90"
                  >
                    Salvar
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Impressões da comunidade para este volume (com anti-spoiler blur) */}
          {communityMatches.length > 0 && (
            <div className="space-y-2.5">
              <h3 className="font-mono-meta text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Impressões sobre este volume
              </h3>
              <div className="space-y-2">
                {communityMatches.map((entry) => (
                  <div
                    key={entry.id}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3"
                  >
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-xs font-semibold text-[var(--text-primary)] truncate">
                          {entry.displayName}
                        </span>
                        <span className="font-mono-meta text-[11px] text-[var(--text-muted)]">
                          @{entry.username}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <StarRating value={entry.rating} readOnly size={12} />
                        {entry.isFavorite && (
                          <Heart
                            className="h-3 w-3 text-[var(--heart)]"
                            fill="currentColor"
                          />
                        )}
                      </div>
                    </div>
                    <SpoilerText
                      text={entry.impression}
                      containsSpoiler={entry.containsSpoiler}
                      className="text-xs"
                      compact
                    />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Rodapé fixo com botão discreto "Gerar Card" */}
        <div className="flex items-center justify-between gap-3 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 sm:px-5">
          <span className="text-xs text-[var(--text-muted)] truncate">
            {isRead
              ? `Registrado em ${dateDraft || todayISO()}`
              : '1 clique para marcar como lido'}
          </span>

          <button
            type="button"
            onClick={handleGenerateCard}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[var(--accent)] bg-[var(--accent-soft)] px-4 py-2 text-xs font-semibold text-[var(--accent)] transition hover:bg-[var(--accent)] hover:text-[#FAF6EE]"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Gerar Card</span>
          </button>
        </div>
      </div>
    </div>
  )
}
