import { useState } from 'react'
import { Eye, EyeOff, AlertTriangle } from 'lucide-react'

interface SpoilerTextProps {
  text: string
  containsSpoiler: boolean
  className?: string
  compact?: boolean
}

export function SpoilerText({
  text,
  containsSpoiler,
  className = '',
  compact = false,
}: SpoilerTextProps) {
  const [revealed, setRevealed] = useState(false)

  if (!text) return null

  if (!containsSpoiler) {
    return (
      <p className={`text-[var(--text-secondary)] leading-relaxed ${className}`}>
        {text}
      </p>
    )
  }

  return (
    <div className={`relative ${className}`}>
      <div
        className={
          revealed
            ? 'spoiler-revealed'
            : 'spoiler-blur select-none'
        }
        aria-hidden={!revealed}
      >
        <p className="text-[var(--text-secondary)] leading-relaxed">{text}</p>
      </div>

      {!revealed ? (
        <div className="absolute inset-0 flex items-center justify-center p-2">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              setRevealed(true)
            }}
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--bg-elevated)]/95 px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] shadow-sm backdrop-blur-sm transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
          >
            <AlertTriangle className="h-3.5 w-3.5 text-[var(--accent)]" />
            <span>{compact ? 'Mostrar spoiler' : 'Contém spoiler · Mostrar spoiler'}</span>
            <Eye className="h-3.5 w-3.5 opacity-70" />
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            setRevealed(false)
          }}
          className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-mono-meta text-[var(--text-muted)] transition hover:text-[var(--accent)]"
        >
          <EyeOff className="h-3 w-3" />
          <span>Ocultar spoiler</span>
        </button>
      )}
    </div>
  )
}
