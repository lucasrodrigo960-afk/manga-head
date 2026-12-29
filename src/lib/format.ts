const MONTHS_PT = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
]

const MONTHS_SHORT_PT = [
  'jan.',
  'fev.',
  'mar.',
  'abr.',
  'mai.',
  'jun.',
  'jul.',
  'ago.',
  'set.',
  'out.',
  'nov.',
  'dez.',
]

export function todayISO(): string {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function formatVolumeBadge(volumeNumber: number): string {
  return `VOL. ${String(volumeNumber).padStart(2, '0')}`
}

export function formatRating(rating: number | null | undefined): string {
  if (rating === null || rating === undefined) return '—'
  return rating.toFixed(1).replace('.', ',')
}

export function formatDateShortPT(isoDate: string | null | undefined): string {
  if (!isoDate) return 'Sem data'
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate)
  if (!match) return isoDate
  const year = Number(match[1])
  const monthIdx = Number(match[2]) - 1
  const day = Number(match[3])
  if (monthIdx < 0 || monthIdx > 11) return isoDate
  return `${String(day).padStart(2, '0')} ${MONTHS_SHORT_PT[monthIdx]} ${year}`
}

export function formatDateEditorialPT(isoDate: string | null | undefined): string {
  if (!isoDate) return 'Data não informada'
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate)
  if (!match) return isoDate
  const year = Number(match[1])
  const monthIdx = Number(match[2]) - 1
  const day = Number(match[3])
  if (monthIdx < 0 || monthIdx > 11) return isoDate
  return `${day} de ${MONTHS_PT[monthIdx]} de ${year}`
}

export function toMonthKey(isoDate: string | null | undefined): string {
  if (!isoDate || isoDate.length < 7) return ''
  return isoDate.slice(0, 7)
}

export function formatMonthHeadingPT(monthKey: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(monthKey)
  if (!match) return monthKey
  const year = Number(match[1])
  const monthIdx = Number(match[2]) - 1
  const name = MONTHS_PT[monthIdx] ?? ''
  return `${name.charAt(0).toUpperCase()}${name.slice(1)} de ${year}`
}

export function getMonthNameLowerPT(monthKey: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(monthKey)
  if (!match) return monthKey
  const monthIdx = Number(match[2]) - 1
  return MONTHS_PT[monthIdx] ?? monthKey
}

export function getVolumeLogKey(malId: number, volumeNumber: number): string {
  return `${malId}:${volumeNumber}`
}

export function pluralize(count: number, singular: string, plural: string): string {
  return `${count} ${count === 1 ? singular : plural}`
}

export function getCurrentMonthKey(): string {
  return todayISO().slice(0, 7)
}
