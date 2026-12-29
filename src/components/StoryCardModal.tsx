import { useState, useEffect, useMemo, useRef } from 'react'
import { toBlob } from 'html-to-image'
import {
  X,
  Download,
  Share2,
  Loader2,
  AlertTriangle,
  Sparkles,
  Check,
  Heart,
} from 'lucide-react'
import { useApp } from '../context/AppContext'
import {
  formatDateEditorialPT,
  formatMonthHeadingPT,
  formatRating,
  formatVolumeBadge,
  getCurrentMonthKey,
  getMonthNameLowerPT,
  pluralize,
  toMonthKey,
} from '../lib/format'
import {
  buildEditorialCoverFallback,
  tryResolveCorsSafeDataUrl,
} from '../lib/imageUtils'
import type { StoryCardKind, StoryCardTheme, VolumeLog } from '../types'
import { MangaHeadLogo } from './MangaHeadLogo'

const CARD_W = 1080
const CARD_H = 1920

function CardStars({
  value,
  filledColor,
  emptyColor,
  size = 42,
}: {
  value: number
  filledColor: string
  emptyColor: string
  size?: number
}) {
  const path =
    'M12 2.2l2.92 5.92 6.53.95-4.72 4.6 1.11 6.5L12 17.1l-5.84 3.07 1.11-6.5-4.72-4.6 6.53-.95L12 2.2z'

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
      {[1, 2, 3, 4, 5].map((star) => {
        const fill = Math.max(0, Math.min(1, value - (star - 1)))
        const full = fill >= 0.75
        const half = !full && fill >= 0.25
        const clipId = `story-clip-${star}-${size}`
        return (
          <svg
            key={star}
            width={size}
            height={size}
            viewBox="0 0 24 24"
            xmlns="http://www.w3.org/2000/svg"
          >
            {half && (
              <defs>
                <clipPath id={clipId}>
                  <rect x="0" y="0" width="12" height="24" />
                </clipPath>
              </defs>
            )}
            <path d={path} fill={full ? filledColor : emptyColor} />
            {half && <path d={path} fill={filledColor} clipPath={`url(#${clipId})`} />}
          </svg>
        )
      })}
    </div>
  )
}

interface ResolvedCoverMap {
  [key: string]: string
}

export function StoryCardModal() {
  const {
    state,
    storyRequest,
    closeStoryCard,
    getSeries,
    getVolumeLog,
    getEffectiveCover,
    showToast,
  } = useApp()

  const [kind, setKind] = useState<StoryCardKind>('volume')
  const [cardTheme, setCardTheme] = useState<StoryCardTheme>('papel')
  const [monthKey, setMonthKey] = useState<string>(getCurrentMonthKey())
  const [exporting, setExporting] = useState(false)
  const [corsNotice, setCorsNotice] = useState(false)
  const [safeCovers, setSafeCovers] = useState<ResolvedCoverMap>({})
  const [brokenCoverKeys, setBrokenCoverKeys] = useState<Record<string, boolean>>({})
  const [previewScale, setPreviewScale] = useState(0.24)
  const [justExported, setJustExported] = useState(false)

  const previewFrameRef = useRef<HTMLDivElement | null>(null)
  const exportNodeRef = useRef<HTMLDivElement | null>(null)

  const readLogs = useMemo(
    () =>
      Object.values(state.volumeLogs)
        .filter((l) => l.isRead && l.readDate)
        .sort((a, b) => (b.readDate ?? '').localeCompare(a.readDate ?? '')),
    [state.volumeLogs],
  )

  const availableMonths = useMemo(() => {
    const set = new Set<string>()
    set.add(getCurrentMonthKey())
    for (const l of readLogs) {
      const mk = toMonthKey(l.readDate)
      if (mk) set.add(mk)
    }
    return Array.from(set).sort((a, b) => b.localeCompare(a))
  }, [readLogs])

  useEffect(() => {
    if (!storyRequest) return
    setKind(storyRequest.kind)
    if (storyRequest.monthKey) {
      setMonthKey(storyRequest.monthKey)
    } else if (availableMonths.length > 0) {
      setMonthKey(availableMonths[0])
    }
    setJustExported(false)
    setCorsNotice(false)
  }, [storyRequest, availableMonths])

  // Escala dinâmica do preview 9:16 dentro do modal
  useEffect(() => {
    if (!storyRequest) return
    const update = () => {
      const el = previewFrameRef.current
      if (!el) return
      setPreviewScale(el.clientWidth / CARD_W)
    }
    update()
    const ro = new ResizeObserver(update)
    if (previewFrameRef.current) ro.observe(previewFrameRef.current)
    window.addEventListener('resize', update)
    return () => {
      ro.disconnect()
      window.removeEventListener('resize', update)
    }
  }, [storyRequest])

  // Escape para fechar
  useEffect(() => {
    if (!storyRequest) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeStoryCard()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [storyRequest, closeStoryCard])

  // Resolver volume alvo para card individual
  const targetVolumeLog: VolumeLog | undefined = useMemo(() => {
    if (storyRequest?.malId && storyRequest?.volumeNumber) {
      return (
        getVolumeLog(storyRequest.malId, storyRequest.volumeNumber) ?? {
          id: `${storyRequest.malId}:${storyRequest.volumeNumber}`,
          malId: storyRequest.malId,
          volumeNumber: storyRequest.volumeNumber,
          isRead: true,
          isFavorite: false,
          rating: null,
          impression: '',
          containsSpoiler: false,
          readDate: new Date().toISOString().slice(0, 10),
          customCoverUrl: null,
          updatedAt: new Date().toISOString(),
        }
      )
    }
    return readLogs[0]
  }, [storyRequest, getVolumeLog, readLogs])

  const targetSeries = targetVolumeLog
    ? getSeries(targetVolumeLog.malId)
    : undefined

  // Logs do mês selecionado
  const monthLogs = useMemo(
    () => readLogs.filter((l) => toMonthKey(l.readDate) === monthKey),
    [readLogs, monthKey],
  )

  const monthAvgRating = useMemo(() => {
    const rated = monthLogs.filter((l) => l.rating !== null)
    if (rated.length === 0) return null
    const sum = rated.reduce((acc, l) => acc + (l.rating ?? 0), 0)
    return sum / rated.length
  }, [monthLogs])

  // Pré-resolve imagens em data URL (CORS-safe) sempre que o conteúdo do card mudar
  useEffect(() => {
    if (!storyRequest) return
    let cancelled = false

    async function preload() {
      const jobs: Array<{ key: string; url: string; title: string; vol?: number }> = []

      if (targetVolumeLog && targetSeries) {
        jobs.push({
          key: `vol:${targetVolumeLog.id}`,
          url: getEffectiveCover(targetVolumeLog.malId, targetVolumeLog.volumeNumber),
          title: targetSeries.title,
          vol: targetVolumeLog.volumeNumber,
        })
      }

      state.profile.topFour.forEach((slot, idx) => {
        if (!slot) return
        const s = getSeries(slot.malId)
        if (!s) return
        jobs.push({
          key: `top4:${idx}:${slot.malId}`,
          url: slot.customCoverUrl || getEffectiveCover(slot.malId, slot.volumeNumber),
          title: s.title,
          vol: slot.volumeNumber ?? undefined,
        })
      })

      monthLogs.slice(0, 9).forEach((l) => {
        const s = getSeries(l.malId)
        if (!s) return
        jobs.push({
          key: `month:${l.id}`,
          url: getEffectiveCover(l.malId, l.volumeNumber),
          title: s.title,
          vol: l.volumeNumber,
        })
      })

      const resolved: ResolvedCoverMap = {}
      let anyBlocked = false

      await Promise.all(
        jobs.map(async (job) => {
          const dataUrl = await tryResolveCorsSafeDataUrl(job.url)
          if (dataUrl) {
            resolved[job.key] = dataUrl
          } else {
            anyBlocked = true
            resolved[job.key] = job.url // Mantém visual no preview; fallback editorial só se export falhar
          }
        }),
      )

      if (!cancelled) {
        setSafeCovers(resolved)
        setCorsNotice(anyBlocked)
      }
    }

    preload()
    return () => {
      cancelled = true
    }
  }, [storyRequest, targetVolumeLog, targetSeries, state.profile.topFour, monthLogs, getSeries, getEffectiveCover])

  if (!storyRequest) return null

  const getCardCoverSrc = (
    key: string,
    rawUrl: string,
    title: string,
    vol?: number,
    forceFallback = false,
  ) => {
    if (forceFallback || brokenCoverKeys[key]) {
      return buildEditorialCoverFallback(title, vol, cardTheme !== 'papel')
    }
    const candidate = safeCovers[key] ?? rawUrl
    if (!candidate) return buildEditorialCoverFallback(title, vol, cardTheme !== 'papel')
    return candidate
  }

  const markCoverBroken = (key: string) => {
    setBrokenCoverKeys((prev) => (prev[key] ? prev : { ...prev, [key]: true }))
  }

  // Paleta de acordo com o estilo escolhido
  const palette =
    cardTheme === 'papel'
      ? {
          bg: '#F4EFE6',
          surface: '#FAF6EE',
          ink: '#141416',
          muted: '#6E6B64',
          accent: '#4A6FA5',
          border: 'rgba(20, 20, 22, 0.16)',
          starEmpty: 'rgba(20, 20, 22, 0.18)',
          heart: '#C63B4D',
          guide: 'rgba(74, 111, 165, 0.25)',
        }
      : {
          bg: '#141416',
          surface: 'rgba(255, 255, 255, 0.06)',
          ink: '#F4EFE6',
          muted: '#B8B2A6',
          accent: '#7CA1D6',
          border: 'rgba(244, 239, 230, 0.2)',
          starEmpty: 'rgba(244, 239, 230, 0.22)',
          heart: '#F06478',
          guide: 'rgba(124, 161, 214, 0.26)',
        }

  const heroBlurUrl = (() => {
    if (kind === 'volume' && targetVolumeLog && targetSeries) {
      return getCardCoverSrc(
        `vol:${targetVolumeLog.id}`,
        getEffectiveCover(targetVolumeLog.malId, targetVolumeLog.volumeNumber),
        targetSeries.title,
        targetVolumeLog.volumeNumber,
      )
    }
    if (kind === 'top4') {
      const first = state.profile.topFour.find(Boolean)
      if (first) {
        const s = getSeries(first.malId)
        if (s) {
          return getCardCoverSrc(
            `top4:0:${first.malId}`,
            first.customCoverUrl || getEffectiveCover(first.malId, first.volumeNumber),
            s.title,
            first.volumeNumber ?? undefined,
          )
        }
      }
    }
    const firstMonth = monthLogs[0]
    if (firstMonth) {
      const s = getSeries(firstMonth.malId)
      if (s) {
        return getCardCoverSrc(
          `month:${firstMonth.id}`,
          getEffectiveCover(firstMonth.malId, firstMonth.volumeNumber),
          s.title,
          firstMonth.volumeNumber,
        )
      }
    }
    return ''
  })()

  const handleExport = async (mode: 'share' | 'download') => {
    if (!exportNodeRef.current) return
    setExporting(true)
    setJustExported(false)

    try {
      // Se alguma capa remota ainda não estiver em data URL (bloqueio de CORS), substitui pelo pôster editorial antes da captura
      const imgs = Array.from(exportNodeRef.current.querySelectorAll('img'))
      const restoreSrcs: Array<{ img: HTMLImageElement; prev: string }> = []
      let usedFallback = false

      for (const img of imgs) {
        if (img.src && !img.src.startsWith('data:')) {
          const fallbackTitle = img.getAttribute('data-fallback-title') || 'Manga Head'
          const fallbackVol = img.getAttribute('data-fallback-vol')
          restoreSrcs.push({ img, prev: img.src })
          img.src = buildEditorialCoverFallback(
            fallbackTitle,
            fallbackVol ? Number(fallbackVol) : undefined,
            cardTheme !== 'papel',
          )
          usedFallback = true
        }
      }

      if (usedFallback) {
        await new Promise((r) => setTimeout(r, 80))
      }

      await document.fonts?.ready

      const blob = await toBlob(exportNodeRef.current, {
        width: CARD_W,
        height: CARD_H,
        pixelRatio: 1,
        cacheBust: true,
        backgroundColor: cardTheme === 'papel' ? '#F4EFE6' : '#141416',
      })

      // Restaura as capas no nó de export
      for (const { img, prev } of restoreSrcs) {
        img.src = prev
      }

      if (!blob) throw new Error('Falha ao renderizar imagem PNG.')

      const fileName =
        kind === 'volume' && targetSeries && targetVolumeLog
          ? `manga-head-${targetSeries.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-vol-${String(
              targetVolumeLog.volumeNumber,
            ).padStart(2, '0')}.png`
          : kind === 'top4'
            ? `manga-head-top4-${state.profile.username}.png`
            : `manga-head-retrospectiva-${monthKey}.png`

      const file = new File([blob], fileName, { type: 'image/png' })

      if (
        mode === 'share' &&
        typeof navigator.share === 'function' &&
        navigator.canShare?.({ files: [file] })
      ) {
        await navigator.share({
          files: [file],
          title: 'Manga Head',
          text: 'Meu registro no Manga Head (@' + state.profile.username + ')',
        })
        showToast('Card enviado para compartilhamento!')
      } else {
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = fileName
        document.body.appendChild(a)
        a.click()
        a.remove()
        window.setTimeout(() => URL.revokeObjectURL(url), 1500)
        showToast(
          usedFallback
            ? 'PNG salvo com pôster editorial (capa externa bloqueou CORS).'
            : 'Card 9:16 (1080×1920) baixado!',
          usedFallback ? 'info' : 'success',
        )
      }

      setJustExported(true)
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        showToast('Não foi possível gerar o PNG. Tente novamente.', 'error')
      }
    } finally {
      setExporting(false)
    }
  }

  /**
   * Renderiza o card editorial exatamente em 1080 × 1920px (estilos inline
   * para fidelidade absoluta no html-to-image).
   */
  const renderCardContent = () => (
    <div
      style={{
        width: CARD_W,
        height: CARD_H,
        position: 'relative',
        overflow: 'hidden',
        backgroundColor: palette.bg,
        color: palette.ink,
        fontFamily: 'Inter, system-ui, sans-serif',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: '130px 92px 136px 92px',
        boxSizing: 'border-box',
      }}
    >
      {/* Fundo texturizado */}
      {cardTheme === 'papel' && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            backgroundImage:
              'radial-gradient(rgba(20,20,22,0.08) 1.5px, transparent 1.5px), radial-gradient(rgba(74,111,165,0.07) 1.2px, transparent 1.2px)',
            backgroundSize: '26px 26px, 52px 52px',
            backgroundPosition: '0 0, 13px 13px',
            pointerEvents: 'none',
          }}
        />
      )}

      {cardTheme === 'nanquim' && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            backgroundImage:
              'radial-gradient(rgba(244,239,230,0.07) 1.4px, transparent 1.4px), radial-gradient(rgba(124,161,214,0.12) 1.1px, transparent 1.1px)',
            backgroundSize: '26px 26px, 52px 52px',
            backgroundPosition: '0 0, 13px 13px',
            pointerEvents: 'none',
          }}
        />
      )}

      {cardTheme === 'blur' && (
        <>
          {heroBlurUrl && (
            <img
              src={heroBlurUrl}
              alt=""
              data-fallback-title={targetSeries?.title || 'Manga Head'}
              style={{
                position: 'absolute',
                inset: -80,
                width: CARD_W + 160,
                height: CARD_H + 160,
                objectFit: 'cover',
                filter: 'blur(52px) saturate(1.15)',
                transform: 'scale(1.08)',
              }}
            />
          )}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background:
                'linear-gradient(180deg, rgba(20,20,22,0.72) 0%, rgba(20,20,22,0.58) 45%, rgba(20,20,22,0.88) 100%)',
            }}
          />
        </>
      )}

      {/* Linhas-guia técnicas de arquivo (cantoneiras em Azul de Rascunho) */}
      <div
        style={{
          position: 'absolute',
          inset: 52,
          border: `2px solid ${palette.guide}`,
          pointerEvents: 'none',
        }}
      />
      <div
        style={{
          position: 'absolute',
          top: 52,
          left: '50%',
          transform: 'translateX(-50%)',
          width: 2,
          height: 36,
          backgroundColor: palette.accent,
        }}
      />
      <div
        style={{
          position: 'absolute',
          bottom: 52,
          left: '50%',
          transform: 'translateX(-50%)',
          width: 2,
          height: 36,
          backgroundColor: palette.accent,
        }}
      />

      {/* Cabeçalho editorial do card */}
      <div
        style={{
          position: 'relative',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderBottom: `2px solid ${palette.border}`,
          paddingBottom: 28,
        }}
      >
        <div
          style={{
            fontFamily: 'IBM Plex Mono, monospace',
            fontSize: 22,
            fontWeight: 600,
            letterSpacing: '0.16em',
            textTransform: 'uppercase',
            color: palette.accent,
          }}
        >
          {kind === 'volume'
            ? 'FICHA DE LEITURA'
            : kind === 'top4'
              ? 'TOP 4 FAVORITOS'
              : 'RETROSPECTIVA MENSAL'}
        </div>
        <div
          style={{
            fontFamily: 'IBM Plex Mono, monospace',
            fontSize: 22,
            color: palette.muted,
          }}
        >
          {kind === 'volume' && targetVolumeLog?.readDate
            ? formatDateEditorialPT(targetVolumeLog.readDate)
            : kind === 'monthly'
              ? formatMonthHeadingPT(monthKey).toUpperCase()
              : 'ARQUIVO PESSOAL'}
        </div>
      </div>

      {/* CONTEÚDO CENTRAL */}
      <div
        style={{
          position: 'relative',
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          alignItems: 'center',
          paddingTop: 48,
          paddingBottom: 48,
        }}
      >
        {/* CARD 1: VOLUME FINALIZADO */}
        {kind === 'volume' && targetVolumeLog && targetSeries && (
          <div
            style={{
              width: '100%',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              textAlign: 'center',
              gap: 38,
            }}
          >
            {/* Capa */}
            <div style={{ position: 'relative' }}>
              <div
                style={{
                  width: 560,
                  height: 840,
                  borderRadius: 14,
                  overflow: 'hidden',
                  border: `3px solid ${palette.ink}`,
                  boxShadow:
                    cardTheme === 'papel'
                      ? '0 34px 70px -24px rgba(20,20,22,0.45)'
                      : '0 34px 80px -20px rgba(0,0,0,0.85)',
                  backgroundColor: '#EAE3D5',
                }}
              >
                <img
                  src={getCardCoverSrc(
                    `vol:${targetVolumeLog.id}`,
                    getEffectiveCover(targetVolumeLog.malId, targetVolumeLog.volumeNumber),
                    targetSeries.title,
                    targetVolumeLog.volumeNumber,
                  )}
                  alt={targetSeries.title}
                  onError={() => markCoverBroken(`vol:${targetVolumeLog.id}`)}
                  data-fallback-title={targetSeries.title}
                  data-fallback-vol={String(targetVolumeLog.volumeNumber)}
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                />
              </div>

              <div
                style={{
                  position: 'absolute',
                  top: 26,
                  left: 26,
                  backgroundColor: '#4A6FA5',
                  color: '#FAF6EE',
                  fontFamily: 'IBM Plex Mono, monospace',
                  fontWeight: 600,
                  fontSize: 28,
                  letterSpacing: '0.08em',
                  padding: '10px 22px',
                  borderRadius: 8,
                  boxShadow: '0 6px 18px rgba(0,0,0,0.28)',
                }}
              >
                {formatVolumeBadge(targetVolumeLog.volumeNumber)}
              </div>
            </div>

            {/* Título & autor */}
            <div>
              <div
                style={{
                  fontFamily: 'Space Grotesk, sans-serif',
                  fontSize: 64,
                  fontWeight: 700,
                  lineHeight: 1.04,
                  letterSpacing: '-0.03em',
                  color: palette.ink,
                  maxWidth: 860,
                }}
              >
                {targetSeries.title}
              </div>
              <div
                style={{
                  marginTop: 12,
                  fontFamily: 'IBM Plex Mono, monospace',
                  fontSize: 24,
                  color: palette.muted,
                  letterSpacing: '0.06em',
                  textTransform: 'uppercase',
                }}
              >
                {targetSeries.authors.join(' · ')}
              </div>
            </div>

            {/* Estrelas + Coração */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 24 }}>
              {targetVolumeLog.rating !== null ? (
                <>
                  <CardStars
                    value={targetVolumeLog.rating}
                    filledColor={palette.ink}
                    emptyColor={palette.starEmpty}
                    size={48}
                  />
                  <span
                    style={{
                      fontFamily: 'IBM Plex Mono, monospace',
                      fontSize: 34,
                      fontWeight: 600,
                      color: palette.ink,
                    }}
                  >
                    {formatRating(targetVolumeLog.rating)}
                  </span>
                </>
              ) : (
                <span
                  style={{
                    fontFamily: 'IBM Plex Mono, monospace',
                    fontSize: 24,
                    color: palette.muted,
                    letterSpacing: '0.1em',
                  }}
                >
                  VOLUME CONCLUÍDO
                </span>
              )}

              {targetVolumeLog.isFavorite && (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    width: 58,
                    height: 58,
                    borderRadius: 999,
                    backgroundColor: palette.surface,
                    border: `2px solid ${palette.heart}`,
                  }}
                >
                  <Heart size={30} fill={palette.heart} color={palette.heart} />
                </div>
              )}
            </div>

            {/* Frase curta (respeitando anti-spoiler) */}
            {targetVolumeLog.impression && (
              <div
                style={{
                  maxWidth: 820,
                  padding: '26px 38px',
                  borderRadius: 16,
                  backgroundColor: palette.surface,
                  border: `2px solid ${palette.border}`,
                }}
              >
                {targetVolumeLog.containsSpoiler ? (
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 14,
                      fontFamily: 'IBM Plex Mono, monospace',
                      fontSize: 25,
                      fontWeight: 500,
                      color: palette.accent,
                    }}
                  >
                    <span>⚠ Impressão com spoiler — ocultada para o card</span>
                  </div>
                ) : (
                  <div
                    style={{
                      fontSize: 30,
                      lineHeight: 1.42,
                      color: palette.ink,
                      fontStyle: 'italic',
                    }}
                  >
                    “{targetVolumeLog.impression}”
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* CARD 2: TOP 4 DO PERFIL */}
        {kind === 'top4' && (
          <div
            style={{
              width: '100%',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 44,
            }}
          >
            <div style={{ textAlign: 'center' }}>
              <div
                style={{
                  fontFamily: 'Space Grotesk, sans-serif',
                  fontSize: 66,
                  fontWeight: 700,
                  letterSpacing: '-0.03em',
                  color: palette.ink,
                }}
              >
                {state.profile.displayName}
              </div>
              <div
                style={{
                  fontFamily: 'IBM Plex Mono, monospace',
                  fontSize: 28,
                  color: palette.accent,
                  marginTop: 8,
                }}
              >
                @{state.profile.username}
              </div>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: 30,
                width: 820,
              }}
            >
              {[0, 1, 2, 3].map((idx) => {
                const slot = state.profile.topFour[idx]
                const s = slot ? getSeries(slot.malId) : undefined
                return (
                  <div
                    key={idx}
                    style={{
                      position: 'relative',
                      height: 550,
                      borderRadius: 14,
                      overflow: 'hidden',
                      border: `3px solid ${palette.ink}`,
                      backgroundColor: palette.surface,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {slot && s ? (
                      <>
                        <img
                          src={getCardCoverSrc(
                            `top4:${idx}:${slot.malId}`,
                            slot.customCoverUrl ||
                              getEffectiveCover(slot.malId, slot.volumeNumber),
                            s.title,
                            slot.volumeNumber ?? undefined,
                          )}
                          alt={s.title}
                          onError={() => markCoverBroken(`top4:${idx}:${slot.malId}`)}
                          data-fallback-title={s.title}
                          data-fallback-vol={
                            slot.volumeNumber ? String(slot.volumeNumber) : undefined
                          }
                          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                        />
                        {slot.volumeNumber && (
                          <div
                            style={{
                              position: 'absolute',
                              top: 16,
                              left: 16,
                              backgroundColor: '#4A6FA5',
                              color: '#FAF6EE',
                              fontFamily: 'IBM Plex Mono, monospace',
                              fontSize: 20,
                              fontWeight: 600,
                              padding: '6px 14px',
                              borderRadius: 6,
                            }}
                          >
                            {formatVolumeBadge(slot.volumeNumber)}
                          </div>
                        )}
                      </>
                    ) : (
                      <span
                        style={{
                          fontFamily: 'IBM Plex Mono, monospace',
                          fontSize: 24,
                          color: palette.muted,
                        }}
                      >
                        SLOT 0{idx + 1}
                      </span>
                    )}
                  </div>
                )
              })}
            </div>

            {state.profile.bio && (
              <div
                style={{
                  maxWidth: 780,
                  textAlign: 'center',
                  fontSize: 27,
                  lineHeight: 1.4,
                  color: palette.muted,
                }}
              >
                {state.profile.bio}
              </div>
            )}
          </div>
        )}

        {/* CARD 3: RETROSPECTIVA MENSAL */}
        {kind === 'monthly' && (
          <div
            style={{
              width: '100%',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 46,
              textAlign: 'center',
            }}
          >
            <div>
              <div
                style={{
                  fontFamily: 'Space Grotesk, sans-serif',
                  fontSize: 152,
                  fontWeight: 700,
                  lineHeight: 0.9,
                  letterSpacing: '-0.05em',
                  color: palette.accent,
                }}
              >
                {monthLogs.length}
              </div>
              <div
                style={{
                  marginTop: 18,
                  fontFamily: 'Space Grotesk, sans-serif',
                  fontSize: 48,
                  fontWeight: 600,
                  color: palette.ink,
                }}
              >
                {pluralize(monthLogs.length, 'volume lido', 'volumes lidos')} em{' '}
                {getMonthNameLowerPT(monthKey)}
              </div>
            </div>

            {/* Mini-mosaico das capas lidas */}
            {monthLogs.length > 0 ? (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns:
                    monthLogs.length <= 4 ? 'repeat(2, 1fr)' : 'repeat(3, 1fr)',
                  gap: 22,
                  width: 820,
                }}
              >
                {monthLogs.slice(0, monthLogs.length <= 4 ? 4 : 6).map((l) => {
                  const s = getSeries(l.malId)
                  if (!s) return null
                  return (
                    <div
                      key={l.id}
                      style={{
                        position: 'relative',
                        height: monthLogs.length <= 4 ? 420 : 350,
                        borderRadius: 12,
                        overflow: 'hidden',
                        border: `2.5px solid ${palette.ink}`,
                        backgroundColor: palette.surface,
                      }}
                    >
                      <img
                        src={getCardCoverSrc(
                          `month:${l.id}`,
                          getEffectiveCover(l.malId, l.volumeNumber),
                          s.title,
                          l.volumeNumber,
                        )}
                        alt={s.title}
                        onError={() => markCoverBroken(`month:${l.id}`)}
                        data-fallback-title={s.title}
                        data-fallback-vol={String(l.volumeNumber)}
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                      />
                      <div
                        style={{
                          position: 'absolute',
                          top: 12,
                          left: 12,
                          backgroundColor: '#4A6FA5',
                          color: '#FAF6EE',
                          fontFamily: 'IBM Plex Mono, monospace',
                          fontSize: 18,
                          fontWeight: 600,
                          padding: '5px 11px',
                          borderRadius: 5,
                        }}
                      >
                        {formatVolumeBadge(l.volumeNumber)}
                      </div>
                    </div>
                  )
                })}
              </div>
            ) : (
              <div
                style={{
                  padding: '60px 40px',
                  border: `2px dashed ${palette.border}`,
                  borderRadius: 18,
                  fontFamily: 'IBM Plex Mono, monospace',
                  fontSize: 26,
                  color: palette.muted,
                }}
              >
                Nenhum volume registrado neste mês ainda.
              </div>
            )}

            {/* Média de estrelas do mês */}
            {monthAvgRating !== null && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 20,
                  padding: '22px 40px',
                  borderRadius: 999,
                  backgroundColor: palette.surface,
                  border: `2px solid ${palette.border}`,
                }}
              >
                <span
                  style={{
                    fontFamily: 'IBM Plex Mono, monospace',
                    fontSize: 22,
                    color: palette.muted,
                    letterSpacing: '0.1em',
                  }}
                >
                  MÉDIA
                </span>
                <CardStars
                  value={monthAvgRating}
                  filledColor={palette.ink}
                  emptyColor={palette.starEmpty}
                  size={36}
                />
                <span
                  style={{
                    fontFamily: 'IBM Plex Mono, monospace',
                    fontSize: 32,
                    fontWeight: 600,
                    color: palette.ink,
                  }}
                >
                  {formatRating(monthAvgRating)}
                </span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Assinatura Editorial Manga Head */}
      <div
        style={{
          position: 'relative',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderTop: `2px solid ${palette.border}`,
          paddingTop: 30,
        }}
      >
        <div
          style={{
            fontFamily: 'IBM Plex Mono, monospace',
            fontSize: 26,
            fontWeight: 500,
            color: palette.ink,
          }}
        >
          @{state.profile.username} <span style={{ color: palette.accent }}>•</span> Manga Head
        </div>

        <MangaHeadLogo
          size={46}
          inkColor={palette.ink}
          guideColor={palette.accent}
        />
      </div>
    </div>
  )

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-[#141416]/80 p-3 backdrop-blur-sm sm:p-6"
      onClick={closeStoryCard}
      role="dialog"
      aria-modal="true"
      aria-label="Gerador de Card 9:16 para Stories"
    >
      <div
        className="flex max-h-[94dvh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-page)] shadow-2xl md:flex-row"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Coluna Esquerda: Preview ao vivo 9:16 */}
        <div className="flex flex-1 items-center justify-center bg-[#1C1C20] p-4 sm:p-6">
          <div
            ref={previewFrameRef}
            className="relative w-full max-w-[270px] overflow-hidden rounded-xl shadow-2xl ring-1 ring-white/15 sm:max-w-[300px]"
            style={{ aspectRatio: '9 / 16' }}
          >
            <div
              style={{
                width: CARD_W,
                height: CARD_H,
                transformOrigin: 'top left',
                transform: `scale(${previewScale})`,
                pointerEvents: 'none',
              }}
            >
              {renderCardContent()}
            </div>
          </div>
        </div>

        {/* Coluna Direita: Controles */}
        <div className="flex w-full flex-col justify-between border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-6 md:w-[340px] md:border-l md:border-t-0 overflow-y-auto">
          <div className="space-y-5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="inline-flex items-center gap-1.5 font-mono-meta text-[11px] font-semibold uppercase tracking-wider text-[var(--accent)]">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Stories · 1080×1920</span>
                </div>
                <h2 className="mt-1 text-lg font-bold text-[var(--text-primary)]">
                  Gerar Card Editorial
                </h2>
              </div>
              <button
                type="button"
                onClick={closeStoryCard}
                aria-label="Fechar gerador"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Momento do Card */}
            <div className="space-y-2">
              <p className="font-mono-meta text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Tipo de Card
              </p>
              <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-1">
                {(
                  [
                    { id: 'volume', label: 'Volume' },
                    { id: 'top4', label: 'Top 4' },
                    { id: 'monthly', label: 'Mês' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setKind(tab.id)}
                    className={`rounded-lg py-1.5 text-xs font-semibold transition ${
                      kind === tab.id
                        ? 'bg-[var(--accent)] text-[#FAF6EE] shadow-sm'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Seletor de mês quando Retrospectiva */}
            {kind === 'monthly' && (
              <div className="space-y-2">
                <p className="font-mono-meta text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Período
                </p>
                <select
                  value={monthKey}
                  onChange={(e) => setMonthKey(e.target.value)}
                  className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                >
                  {availableMonths.map((mk) => (
                    <option key={mk} value={mk}>
                      {formatMonthHeadingPT(mk)}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Estilo de Fundo */}
            <div className="space-y-2">
              <p className="font-mono-meta text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Estilo de Fundo
              </p>
              <div className="space-y-2">
                {(
                  [
                    {
                      id: 'papel',
                      name: 'Papel de Revista',
                      desc: '#F4EFE6 com retícula editorial',
                      swatch: 'bg-[#F4EFE6] border-[#141416]/25',
                    },
                    {
                      id: 'nanquim',
                      name: 'Nanquim Preto',
                      desc: '#141416 alto contraste',
                      swatch: 'bg-[#141416] border-[#4A6FA5]',
                    },
                    {
                      id: 'blur',
                      name: 'Blur da Capa',
                      desc: 'Capa desfocada com overlay escuro',
                      swatch: 'bg-gradient-to-br from-[#4A6FA5] via-[#2D2A32] to-[#141416] border-white/20',
                    },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setCardTheme(opt.id)}
                    className={`flex w-full items-center gap-3 rounded-xl border p-2.5 text-left transition ${
                      cardTheme === opt.id
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <span className={`h-8 w-8 shrink-0 rounded-lg border ${opt.swatch}`} />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-[var(--text-primary)]">
                        {opt.name}
                      </p>
                      <p className="text-[11px] text-[var(--text-muted)]">{opt.desc}</p>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {corsNotice && (
              <div className="flex items-start gap-2 rounded-xl border border-[var(--accent)]/35 bg-[var(--accent-soft)] p-2.5 text-[11px] text-[var(--text-secondary)]">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[var(--accent)] mt-0.5" />
                <span>
                  Alguma capa externa restringe CORS. Se necessário, o PNG usará um pôster editorial nítido — ou suba a capa no registro do volume.
                </span>
              </div>
            )}
          </div>

          {/* Botões de exportação */}
          <div className="mt-6 space-y-2">
            <button
              type="button"
              disabled={exporting}
              onClick={() => handleExport('share')}
              className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[var(--accent)] px-4 py-3 text-sm font-semibold text-[#FAF6EE] shadow-sm transition hover:bg-[var(--accent-hover)] disabled:opacity-60"
            >
              {exporting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Gerando PNG 9:16...</span>
                </>
              ) : justExported ? (
                <>
                  <Check className="h-4 w-4" />
                  <span>Compartilhar nos Stories</span>
                </>
              ) : (
                <>
                  <Share2 className="h-4 w-4" />
                  <span>Compartilhar nos Stories</span>
                </>
              )}
            </button>

            <button
              type="button"
              disabled={exporting}
              onClick={() => handleExport('download')}
              className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-4 py-2.5 text-xs font-semibold text-[var(--text-primary)] transition hover:border-[var(--accent)] hover:text-[var(--accent)] disabled:opacity-60"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Baixar PNG (1080×1920)</span>
            </button>
          </div>
        </div>
      </div>

      {/* Nó offscreen real em 1080×1920 para captura cristalina via html-to-image */}
      <div
        aria-hidden="true"
        style={{
          position: 'fixed',
          top: 0,
          left: -9999,
          width: CARD_W,
          height: CARD_H,
          pointerEvents: 'none',
          overflow: 'hidden',
        }}
      >
        <div ref={exportNodeRef}>{renderCardContent()}</div>
      </div>
    </div>
  )
}
