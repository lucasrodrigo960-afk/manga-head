interface MangaHeadLogoProps {
  size?: number
  inkColor?: string
  guideColor?: string
  className?: string
  showWordmark?: boolean
  wordmarkClassName?: string
}

/**
 * Marca oficial do Manga Head:
 * Silhueta minimalista de cabeça de mangá em traço nanquim
 * com linhas-guia de construção em azul de rascunho (#4A6FA5).
 */
export function MangaHeadLogo({
  size = 36,
  inkColor = 'var(--text-primary)',
  guideColor = 'var(--accent)',
  className = '',
  showWordmark = false,
  wordmarkClassName = '',
}: MangaHeadLogoProps) {
  return (
    <span className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <svg
        width={size}
        height={Math.round(size * 1.07)}
        viewBox="0 0 120 128"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        {/* Linhas-guia de construção (Azul de Rascunho) */}
        <line
          x1="60"
          y1="6"
          x2="60"
          y2="122"
          stroke={guideColor}
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <line
          x1="12"
          y1="61"
          x2="108"
          y2="61"
          stroke={guideColor}
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <path
          d="M27 65 C 35 88, 85 88, 93 65"
          stroke={guideColor}
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <path
          d="M31 29 C 38 45, 38 56, 31 68"
          stroke={guideColor}
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <path
          d="M89 29 C 82 45, 82 56, 89 68"
          stroke={guideColor}
          strokeWidth="2.2"
          strokeLinecap="round"
        />

        {/* Orelhas */}
        <path
          d="M25 56 C 18 52, 16 65, 21 73 C 24 78, 28 79, 30 75"
          stroke={inkColor}
          strokeWidth="4.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M95 56 C 102 52, 104 65, 99 73 C 96 78, 92 79, 90 75"
          stroke={inkColor}
          strokeWidth="4.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Contorno principal da cabeça */}
        <path
          d="M60 16 C 36 16, 24 34, 25 56 C 26 69, 28 79, 33 87 C 39 97, 50 108, 55 110 C 58 111.5, 62 111.5, 65 110 C 70 108, 81 97, 87 87 C 92 79, 94 69, 95 56 C 96 34, 84 16, 60 16 Z"
          stroke={inkColor}
          strokeWidth="4.2"
          strokeLinejoin="round"
        />
      </svg>

      {showWordmark && (
        <span
          className={`font-display font-bold tracking-[-0.03em] uppercase leading-none ${wordmarkClassName}`}
          style={{ color: inkColor }}
        >
          Manga Head
        </span>
      )}
    </span>
  )
}
