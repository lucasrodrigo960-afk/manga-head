import { useState } from 'react'
import { formatRating } from '../lib/format'

interface StarRatingProps {
  value: number | null
  onChange?: (rating: number | null) => void
  size?: number
  readOnly?: boolean
  showValue?: boolean
  filledColor?: string
  emptyColor?: string
  className?: string
  allowClear?: boolean
}

function StarGlyph({
  fillFraction,
  size,
  filledColor,
  emptyColor,
  uid,
}: {
  fillFraction: number
  size: number
  filledColor: string
  emptyColor: string
  uid: string
}) {
  const path =
    'M12 2.2l2.92 5.92 6.53.95-4.72 4.6 1.11 6.5L12 17.1l-5.84 3.07 1.11-6.5-4.72-4.6 6.53-.95L12 2.2z'

  if (fillFraction >= 1) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
        <path d={path} fill={filledColor} />
      </svg>
    )
  }

  if (fillFraction <= 0) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
        <path d={path} fill={emptyColor} />
      </svg>
    )
  }

  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <defs>
        <clipPath id={uid}>
          <rect x="0" y="0" width="12" height="24" />
        </clipPath>
      </defs>
      <path d={path} fill={emptyColor} />
      <path d={path} fill={filledColor} clipPath={`url(#${uid})`} />
    </svg>
  )
}

export function StarRating({
  value,
  onChange,
  size = 16,
  readOnly = false,
  showValue = false,
  filledColor = 'var(--star)',
  emptyColor = 'var(--star-empty)',
  className = '',
  allowClear = true,
}: StarRatingProps) {
  const [hovered, setHovered] = useState<number | null>(null)
  const displayValue = hovered ?? value ?? 0
  const clipBase = `mh-star-${Math.round(size)}`

  const handleSelect = (next: number) => {
    if (readOnly || !onChange) return
    if (allowClear && value === next) {
      onChange(null)
    } else {
      onChange(next)
    }
  }

  return (
    <div
      className={`inline-flex items-center gap-1 ${className}`}
      onMouseLeave={() => !readOnly && setHovered(null)}
      role={readOnly ? 'img' : 'radiogroup'}
      aria-label={
        value !== null ? `Nota ${formatRating(value)} de 5 estrelas` : 'Sem nota atribuída'
      }
    >
      <div className="inline-flex items-center gap-0.5">
        {[1, 2, 3, 4, 5].map((star) => {
          const fill = Math.max(0, Math.min(1, displayValue - (star - 1)))
          const normalizedFill = fill >= 0.75 ? 1 : fill >= 0.25 ? 0.5 : 0
          const uid = `${clipBase}-${star}-${Math.random().toString(36).slice(2, 6)}`

          if (readOnly) {
            return (
              <span key={star} className="inline-flex">
                <StarGlyph
                  fillFraction={normalizedFill}
                  size={size}
                  filledColor={filledColor}
                  emptyColor={emptyColor}
                  uid={uid}
                />
              </span>
            )
          }

          return (
            <span
              key={star}
              className="relative inline-flex items-center justify-center transition-transform active:scale-90"
              style={{ width: size + 4, height: size + 4 }}
            >
              <StarGlyph
                fillFraction={normalizedFill}
                size={size}
                filledColor={filledColor}
                emptyColor={emptyColor}
                uid={uid}
              />
              <button
                type="button"
                aria-label={`${formatRating(star - 0.5)} estrelas`}
                onMouseEnter={() => setHovered(star - 0.5)}
                onFocus={() => setHovered(star - 0.5)}
                onBlur={() => setHovered(null)}
                onClick={() => handleSelect(star - 0.5)}
                className="absolute inset-y-0 left-0 w-1/2 bg-transparent focus:outline-none focus-visible:ring-1 focus-visible:ring-[var(--accent)] rounded-l"
              />
              <button
                type="button"
                aria-label={`${formatRating(star)} estrelas`}
                onMouseEnter={() => setHovered(star)}
                onFocus={() => setHovered(star)}
                onBlur={() => setHovered(null)}
                onClick={() => handleSelect(star)}
                className="absolute inset-y-0 right-0 w-1/2 bg-transparent focus:outline-none focus-visible:ring-1 focus-visible:ring-[var(--accent)] rounded-r"
              />
            </span>
          )
        })}
      </div>

      {showValue && (
        <span className="font-mono-meta text-xs font-medium text-[var(--text-primary)] ml-0.5">
          {value !== null && value !== undefined ? formatRating(value) : '—'}
        </span>
      )}
    </div>
  )
}
