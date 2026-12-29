import { useState, useEffect, useRef } from 'react'
import { useApp } from '../context/AppContext'
import { formatVolumeBadge } from '../lib/format'
import { buildEditorialCoverFallback } from '../lib/imageUtils'

interface SmartCoverProps {
  src?: string | null
  title: string
  volumeNumber?: number | null
  showVolumeBadge?: boolean
  badgePosition?: 'top-left' | 'top-right'
  className?: string
  aspectClassName?: string
  isRead?: boolean
  isFavorite?: boolean
  isCustomCover?: boolean
}

export function SmartCover({
  src,
  title,
  volumeNumber,
  showVolumeBadge = false,
  badgePosition = 'top-left',
  className = '',
  aspectClassName = 'aspect-[2/3]',
  isCustomCover = false,
}: SmartCoverProps) {
  const { state } = useApp()
  const isDark = state.theme === 'dark'
  const imgRef = useRef<HTMLImageElement | null>(null)
  const [failed, setFailed] = useState(false)
  const [loaded, setLoaded] = useState(() => Boolean(!src || src.startsWith('data:')))

  useEffect(() => {
    setFailed(false)
    if (!src || src.startsWith('data:')) {
      setLoaded(true)
      return
    }
    // Imagens já em cache do navegador não disparam novo onLoad em alguns cenários
    if (imgRef.current && imgRef.current.complete) {
      if (imgRef.current.naturalWidth > 0) {
        setLoaded(true)
      } else {
        setFailed(true)
        setLoaded(true)
      }
      return
    }
    setLoaded(false)
  }, [src])

  const fallback = buildEditorialCoverFallback(
    title,
    volumeNumber ?? undefined,
    isDark,
  )
  const displaySrc = !src || failed ? fallback : src
  const isFallbackOrData = !src || failed || displaySrc.startsWith('data:')

  return (
    <div
      className={`relative overflow-hidden rounded-[6px] bg-[var(--bg-subtle)] ${aspectClassName} ${className}`}
    >
      {!loaded && !isFallbackOrData && (
        <div className="skeleton-block absolute inset-0" aria-hidden="true" />
      )}

      <img
        ref={imgRef}
        src={displaySrc}
        alt={volumeNumber ? `${title} — ${formatVolumeBadge(volumeNumber)}` : title}
        decoding="async"
        onLoad={() => setLoaded(true)}
        onError={() => {
          setFailed(true)
          setLoaded(true)
        }}
        className={`h-full w-full object-cover transition-opacity duration-200 ${
          loaded || isFallbackOrData ? 'opacity-100' : 'opacity-0'
        }`}
      />

      {/* Sutil lombada/brilho de livro impresso */}
      <div
        className="pointer-events-none absolute inset-y-0 left-0 w-[6px] bg-gradient-to-r from-black/22 via-black/6 to-transparent"
        aria-hidden="true"
      />

      {showVolumeBadge && volumeNumber !== null && volumeNumber !== undefined && (
        <span
          className={`font-mono-meta absolute top-2 ${
            badgePosition === 'top-left' ? 'left-2' : 'right-2'
          } rounded-[4px] bg-[#4A6FA5] px-1.5 py-0.5 text-[10px] font-semibold tracking-wider text-[#FAF6EE] shadow-sm`}
        >
          {formatVolumeBadge(volumeNumber)}
        </span>
      )}

      {isCustomCover && (
        <span
          title="Capa personalizada para este volume"
          className="font-mono-meta absolute bottom-1.5 right-1.5 rounded-[3px] bg-[#141416]/75 px-1.5 py-0.5 text-[9px] font-medium uppercase tracking-wider text-[#F4EFE6] backdrop-blur-sm"
        >
          Custom
        </span>
      )}
    </div>
  )
}
