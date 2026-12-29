import { useState, useMemo, useRef } from 'react'
import { Link } from 'react-router-dom'
import {
  Sparkles,
  Heart,
  Plus,
  Edit3,
  BookOpen,
  Download,
  Upload,
  RotateCcw,
  Database,
  Check,
  X,
  ArrowRight,
} from 'lucide-react'
import { useApp } from '../context/AppContext'
import {
  formatDateShortPT,
  formatMonthHeadingPT,
  formatRating,
  formatVolumeBadge,
  pluralize,
  toMonthKey,
} from '../lib/format'
import { SmartCover } from '../components/SmartCover'
import { StarRating } from '../components/StarRating'
import { SpoilerText } from '../components/SpoilerText'
import { MangaPickerModal } from '../components/MangaPickerModal'

export function ProfilePage() {
  const {
    state,
    isSupabaseReady,
    getSeries,
    getEffectiveCover,
    updateProfile,
    setTopFourSlot,
    setCurrentRead,
    openQuickLog,
    openStoryCard,
    resetDemoData,
    exportBackupJson,
    importBackupJson,
    showToast,
  } = useApp()

  const [pickingTopIndex, setPickingTopIndex] = useState<number | null>(null)
  const [pickingCurrentRead, setPickingCurrentRead] = useState(false)
  const [editingProfile, setEditingProfile] = useState(false)
  const [nameDraft, setNameDraft] = useState(state.profile.displayName)
  const [userDraft, setUserDraft] = useState(state.profile.username)
  const [bioDraft, setBioDraft] = useState(state.profile.bio)
  const importInputRef = useRef<HTMLInputElement | null>(null)

  const readLogs = useMemo(
    () =>
      Object.values(state.volumeLogs)
        .filter((l) => l.isRead)
        .sort((a, b) => (b.readDate ?? b.updatedAt).localeCompare(a.readDate ?? a.updatedAt)),
    [state.volumeLogs],
  )

  const favoritesCount = useMemo(
    () => Object.values(state.volumeLogs).filter((l) => l.isFavorite).length,
    [state.volumeLogs],
  )

  const averageRating = useMemo(() => {
    const rated = readLogs.filter((l) => l.rating !== null)
    if (rated.length === 0) return null
    return rated.reduce((s, l) => s + (l.rating ?? 0), 0) / rated.length
  }, [readLogs])

  // Agrupamento do Diário por Mês/Ano
  const timelineGroups = useMemo(() => {
    const map = new Map<string, typeof readLogs>()
    for (const log of readLogs) {
      const mk = toMonthKey(log.readDate) || 'sem-data'
      const arr = map.get(mk) ?? []
      arr.push(log)
      map.set(mk, arr)
    }
    return Array.from(map.entries()).sort((a, b) => b[0].localeCompare(a[0]))
  }, [readLogs])

  const currentSpotlight = state.profile.currentRead
  const spotlightSeries = currentSpotlight ? getSeries(currentSpotlight.malId) : undefined

  const initials = state.profile.displayName
    .split(/\s+/)
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault()
    updateProfile({
      displayName: nameDraft.trim() || state.profile.displayName,
      username:
        userDraft
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9_.-]/g, '') || state.profile.username,
      bio: bioDraft.trim(),
    })
    setEditingProfile(false)
    showToast('Perfil atualizado!')
  }

  const handleExportJson = () => {
    const blob = new Blob([exportBackupJson()], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `manga-head-backup-${state.profile.username}.json`
    a.click()
    URL.revokeObjectURL(url)
    showToast('Backup JSON baixado!')
  }

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const text = await file.text()
    const ok = importBackupJson(text)
    showToast(
      ok ? 'Backup restaurado com sucesso!' : 'Arquivo JSON inválido.',
      ok ? 'success' : 'error',
    )
    e.target.value = ''
  }

  return (
    <div className="space-y-8">
      {/* Cabeçalho do Perfil */}
      <section className="editorial-panel rounded-2xl p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-4">
            <div className="inline-flex h-16 w-16 shrink-0 items-center justify-center rounded-full border-2 border-[var(--border-strong)] bg-[var(--bg-subtle)] font-mono-meta text-lg font-bold text-[var(--text-primary)]">
              {initials || 'MH'}
            </div>
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-bold text-[var(--text-primary)] sm:text-2xl">
                  {state.profile.displayName}
                </h1>
                <span className="font-mono-meta text-xs text-[var(--accent)]">
                  @{state.profile.username}
                </span>
              </div>
              {state.profile.bio && (
                <p className="max-w-lg text-xs leading-relaxed text-[var(--text-secondary)] sm:text-sm">
                  {state.profile.bio}
                </p>
              )}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 font-mono-meta text-xs text-[var(--text-muted)]">
                <span>
                  <strong className="text-[var(--text-primary)]">{readLogs.length}</strong>{' '}
                  vols. lidos
                </span>
                <span>
                  <strong className="text-[var(--text-primary)]">{favoritesCount}</strong>{' '}
                  favoritos
                </span>
                <span>
                  média{' '}
                  <strong className="text-[var(--text-primary)]">
                    {averageRating !== null ? formatRating(averageRating) : '—'}
                  </strong>
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setNameDraft(state.profile.displayName)
                setUserDraft(state.profile.username)
                setBioDraft(state.profile.bio)
                setEditingProfile(true)
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] transition hover:border-[var(--accent)]"
            >
              <Edit3 className="h-3.5 w-3.5" />
              <span>Editar</span>
            </button>

            <button
              type="button"
              onClick={() => openStoryCard({ kind: 'top4' })}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#4A6FA5] px-4 py-2 text-xs font-semibold text-[#FAF6EE] transition hover:bg-[#3B5B8A]"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Card do Top 4</span>
            </button>
          </div>
        </div>
      </section>

      {/* Top 4 Favoritos + Destaque "Lendo agora / Volume do mês" */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Top 4 Favoritos */}
        <div className="space-y-3 lg:col-span-2">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[var(--text-primary)]">
                Top 4 Favoritos
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                Clique em qualquer capa para trocar via busca.
              </p>
            </div>
            <button
              type="button"
              onClick={() => openStoryCard({ kind: 'top4' })}
              className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent)] hover:underline"
            >
              <Sparkles className="h-3 w-3" />
              <span>Gerar Card</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[0, 1, 2, 3].map((idx) => {
              const slot = state.profile.topFour[idx]
              const s = slot ? getSeries(slot.malId) : undefined
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setPickingTopIndex(idx)}
                  className="editorial-panel group relative flex flex-col rounded-xl p-2 text-left transition hover:border-[var(--accent)]"
                >
                  {slot && s ? (
                    <>
                      <SmartCover
                        src={slot.customCoverUrl || getEffectiveCover(slot.malId, slot.volumeNumber)}
                        title={s.title}
                        volumeNumber={slot.volumeNumber}
                        showVolumeBadge={Boolean(slot.volumeNumber)}
                        className="cover-frame w-full"
                      />
                      <p className="mt-2 truncate font-display text-xs font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent)]">
                        {s.title}
                      </p>
                    </>
                  ) : (
                    <div className="flex aspect-[2/3] w-full flex-col items-center justify-center rounded-[6px] border border-dashed border-[var(--border-strong)] bg-[var(--bg-subtle)] text-[var(--text-muted)]">
                      <Plus className="h-5 w-5" />
                      <span className="mt-1 font-mono-meta text-[10px]">
                        Slot 0{idx + 1}
                      </span>
                    </div>
                  )}
                </button>
              )
            })}
          </div>
        </div>

        {/* Destaque "Lendo agora" / "Volume do mês" */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[var(--text-primary)]">
              Lendo agora
            </h2>
            <button
              type="button"
              onClick={() => setPickingCurrentRead(true)}
              className="text-xs font-medium text-[var(--accent)] hover:underline"
            >
              Trocar
            </button>
          </div>

          {currentSpotlight && spotlightSeries ? (
            <div className="editorial-panel flex h-[calc(100%-2.25rem)] flex-col justify-between gap-3 rounded-2xl p-4">
              <div className="flex items-start gap-3.5">
                <button
                  type="button"
                  onClick={() =>
                    openQuickLog(currentSpotlight.malId, currentSpotlight.volumeNumber)
                  }
                  className="w-24 shrink-0"
                >
                  <SmartCover
                    src={getEffectiveCover(
                      currentSpotlight.malId,
                      currentSpotlight.volumeNumber,
                    )}
                    title={spotlightSeries.title}
                    volumeNumber={currentSpotlight.volumeNumber}
                    showVolumeBadge
                    className="cover-frame w-full"
                  />
                </button>

                <div className="min-w-0 flex-1 space-y-1">
                  <span className="font-mono-meta inline-block rounded bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--accent)]">
                    Volume do mês
                  </span>
                  <h3 className="font-display text-base font-bold text-[var(--text-primary)] leading-tight">
                    {spotlightSeries.title}
                  </h3>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    {spotlightSeries.authors.join(', ')}
                  </p>
                  {currentSpotlight.note && (
                    <p className="pt-1 text-xs leading-snug text-[var(--text-secondary)]">
                      “{currentSpotlight.note}”
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() =>
                    openQuickLog(currentSpotlight.malId, currentSpotlight.volumeNumber)
                  }
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-[var(--text-primary)] px-3 py-2 text-xs font-semibold text-[var(--bg-page)] transition hover:opacity-90"
                >
                  <BookOpen className="h-3.5 w-3.5" />
                  <span>Avaliar</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCurrentRead({
                      ...currentSpotlight,
                      volumeNumber: currentSpotlight.volumeNumber + 1,
                    })
                    showToast(
                      `Avançado para ${formatVolumeBadge(currentSpotlight.volumeNumber + 1)}!`,
                    )
                  }}
                  className="inline-flex items-center gap-1 rounded-full border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-2 font-mono-meta text-xs font-semibold text-[var(--text-primary)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
                  title="Avançar para o próximo volume"
                >
                  <span>+1 vol.</span>
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setPickingCurrentRead(true)}
              className="editorial-panel flex min-h-[180px] w-full flex-col items-center justify-center gap-2 rounded-2xl border-dashed p-6 text-[var(--text-muted)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
            >
              <Plus className="h-6 w-6" />
              <span className="text-xs font-medium">Destacar um volume atual</span>
            </button>
          )}
        </div>
      </section>

      {/* Diário de Leitura (Linha do Tempo agrupada por Mês/Ano) */}
      <section className="space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[var(--text-primary)]">
              Diário de Leitura
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Linha do tempo dos volumes concluídos por mês.
            </p>
          </div>
          <Link
            to="/listas"
            className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent)] hover:underline"
          >
            <span>Minhas listas</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {timelineGroups.length === 0 ? (
          <div className="editorial-panel rounded-2xl p-8 text-center text-sm text-[var(--text-muted)]">
            Você ainda não marcou nenhum volume como lido.
          </div>
        ) : (
          <div className="space-y-6">
            {timelineGroups.map(([mk, logs]) => (
              <div key={mk} className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-strong)] pb-2">
                  <div className="flex items-baseline gap-2">
                    <h3 className="font-display text-base font-bold text-[var(--text-primary)]">
                      {mk === 'sem-data' ? 'Sem data definida' : formatMonthHeadingPT(mk)}
                    </h3>
                    <span className="font-mono-meta text-xs text-[var(--text-muted)]">
                      — {pluralize(logs.length, 'volume lido', 'volumes lidos')}
                    </span>
                  </div>

                  {mk !== 'sem-data' && (
                    <button
                      type="button"
                      onClick={() => openStoryCard({ kind: 'monthly', monthKey: mk })}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[var(--accent)] bg-[var(--accent-soft)] px-3 py-1 text-[11px] font-semibold text-[var(--accent)] transition hover:bg-[var(--accent)] hover:text-[#FAF6EE]"
                    >
                      <Sparkles className="h-3 w-3" />
                      <span>Retrospectiva do mês</span>
                    </button>
                  )}
                </div>

                <div className="space-y-2">
                  {logs.map((log) => {
                    const s = getSeries(log.malId)
                    if (!s) return null
                    return (
                      <div
                        key={log.id}
                        className="editorial-panel flex items-start gap-3 rounded-xl p-3 sm:gap-4"
                      >
                        <button
                          type="button"
                          onClick={() => openQuickLog(log.malId, log.volumeNumber)}
                          className="w-12 shrink-0 sm:w-14"
                        >
                          <SmartCover
                            src={getEffectiveCover(log.malId, log.volumeNumber)}
                            title={s.title}
                          />
                        </button>

                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="font-mono-meta shrink-0 rounded-[4px] bg-[#4A6FA5] px-1.5 py-0.5 text-[10px] font-semibold text-[#FAF6EE]">
                                {formatVolumeBadge(log.volumeNumber)}
                              </span>
                              <button
                                type="button"
                                onClick={() => openQuickLog(log.malId, log.volumeNumber)}
                                className="truncate font-display text-sm font-bold text-[var(--text-primary)] hover:text-[var(--accent)]"
                              >
                                {s.title}
                              </button>
                            </div>

                            <span className="font-mono-meta shrink-0 text-[11px] text-[var(--text-muted)]">
                              {formatDateShortPT(log.readDate)}
                            </span>
                          </div>

                          <div className="flex items-center gap-2">
                            <StarRating
                              value={log.rating}
                              readOnly
                              size={13}
                              showValue={log.rating !== null}
                            />
                            {log.isFavorite && (
                              <Heart
                                className="h-3.5 w-3.5 text-[var(--heart)]"
                                fill="currentColor"
                              />
                            )}
                          </div>

                          {log.impression && (
                            <SpoilerText
                              text={log.impression}
                              containsSpoiler={log.containsSpoiler}
                              className="pt-0.5 text-xs"
                              compact
                            />
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            openStoryCard({
                              kind: 'volume',
                              malId: log.malId,
                              volumeNumber: log.volumeNumber,
                            })
                          }
                          title="Gerar card 9:16 deste volume"
                          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[var(--border-subtle)] text-[var(--text-muted)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
                        >
                          <Sparkles className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Dados & Sincronização (Supabase / localStorage) */}
      <section className="editorial-panel flex flex-col items-start justify-between gap-4 rounded-2xl p-4 sm:flex-row sm:items-center sm:p-5">
        <div className="flex items-start gap-3">
          <Database className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]" />
          <div className="space-y-0.5">
            <p className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
              <span>
                {isSupabaseReady
                  ? 'Supabase conectado'
                  : 'Modo local ativo (localStorage)'}
              </span>
              <span className="inline-flex h-2 w-2 rounded-full bg-emerald-500" />
            </p>
            <p className="text-[11px] text-[var(--text-muted)]">
              {isSupabaseReady
                ? 'Sincronização configurada via variáveis VITE_SUPABASE_*.'
                : 'Seus registros ficam salvos neste navegador. Conecte o Supabase quando quiser via .env.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1.5 text-[11px] font-medium text-[var(--text-primary)] hover:border-[var(--accent)]"
          >
            <Download className="h-3 w-3" />
            <span>Exportar</span>
          </button>

          <input
            ref={importInputRef}
            type="file"
            accept="application/json"
            onChange={handleImportJson}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => importInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1.5 text-[11px] font-medium text-[var(--text-primary)] hover:border-[var(--accent)]"
          >
            <Upload className="h-3 w-3" />
            <span>Importar</span>
          </button>

          <button
            type="button"
            onClick={resetDemoData}
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] px-3 py-1.5 text-[11px] font-medium text-[var(--text-muted)] hover:border-[var(--heart)] hover:text-[var(--heart)]"
          >
            <RotateCcw className="h-3 w-3" />
            <span>Restaurar demo</span>
          </button>
        </div>
      </section>

      {/* Modal: Editar perfil */}
      {editingProfile && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#141416]/65 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
          onClick={() => setEditingProfile(false)}
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveProfile}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-t-2xl border border-[var(--border-strong)] bg-[var(--bg-page)] p-5 shadow-2xl sm:rounded-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-[var(--text-primary)]">
                Editar perfil
              </h2>
              <button
                type="button"
                onClick={() => setEditingProfile(false)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3">
              <label className="block space-y-1">
                <span className="font-mono-meta text-[11px] font-semibold uppercase text-[var(--text-muted)]">
                  Nome
                </span>
                <input
                  type="text"
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-sm focus:border-[var(--accent)] focus:outline-none"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-mono-meta text-[11px] font-semibold uppercase text-[var(--text-muted)]">
                  @username (assinatura dos cards)
                </span>
                <input
                  type="text"
                  value={userDraft}
                  onChange={(e) => setUserDraft(e.target.value)}
                  className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 font-mono-meta text-sm focus:border-[var(--accent)] focus:outline-none"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-mono-meta text-[11px] font-semibold uppercase text-[var(--text-muted)]">
                  Bio curta
                </span>
                <textarea
                  rows={2}
                  maxLength={140}
                  value={bioDraft}
                  onChange={(e) => setBioDraft(e.target.value)}
                  className="w-full resize-none rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-sm focus:border-[var(--accent)] focus:outline-none"
                />
              </label>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingProfile(false)}
                className="rounded-full border border-[var(--border-subtle)] px-4 py-2 text-xs font-semibold text-[var(--text-secondary)]"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-full bg-[#4A6FA5] px-5 py-2 text-xs font-semibold text-[#FAF6EE]"
              >
                <Check className="h-3.5 w-3.5" />
                <span>Salvar</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Picker Top 4 */}
      {pickingTopIndex !== null && (
        <MangaPickerModal
          title={`Escolher Top 4 · Slot 0${pickingTopIndex + 1}`}
          subtitle="Selecione o mangá e o número do volume em destaque."
          showVolumeInput
          defaultVolume={state.profile.topFour[pickingTopIndex]?.volumeNumber ?? 1}
          onClose={() => setPickingTopIndex(null)}
          onPick={(series, volumeNumber) => {
            setTopFourSlot(pickingTopIndex, {
              malId: series.malId,
              volumeNumber: volumeNumber ?? null,
            })
            setPickingTopIndex(null)
            showToast(`Slot 0${pickingTopIndex + 1} atualizado com ${series.title}!`)
          }}
        />
      )}

      {/* Picker Lendo agora */}
      {pickingCurrentRead && (
        <MangaPickerModal
          title="Escolher destaque “Lendo agora”"
          subtitle="Qual volume está aberto na sua mesa hoje?"
          showVolumeInput
          defaultVolume={currentSpotlight?.volumeNumber ?? 1}
          onClose={() => setPickingCurrentRead(false)}
          onPick={(series, volumeNumber) => {
            setCurrentRead({
              malId: series.malId,
              volumeNumber: volumeNumber ?? 1,
              note: '',
            })
            setPickingCurrentRead(false)
            showToast(`Lendo agora: ${series.title} ${formatVolumeBadge(volumeNumber ?? 1)}`)
          }}
        />
      )}
    </div>
  )
}
