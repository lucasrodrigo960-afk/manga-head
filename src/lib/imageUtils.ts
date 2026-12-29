/**
 * Utilitários de imagem para upload de capas customizadas
 * e geração segura de PNG 9:16 (evitando erro de canvas tainted por CORS).
 */

export async function compressImageFileToDataUrl(
  file: File,
  maxWidth = 720,
  quality = 0.86,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('Não foi possível ler o arquivo selecionado.'))
    reader.onload = () => {
      const img = new Image()
      img.onerror = () => reject(new Error('O arquivo selecionado não é uma imagem válida.'))
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width)
        const width = Math.round(img.width * scale)
        const height = Math.round(img.height * scale)
        const canvas = document.createElement('canvas')
        canvas.width = width
        canvas.height = height
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          reject(new Error('Falha ao processar a imagem.'))
          return
        }
        ctx.drawImage(img, 0, 0, width, height)
        resolve(canvas.toDataURL('image/jpeg', quality))
      }
      img.src = reader.result as string
    }
    reader.readAsDataURL(file)
  })
}

const dataUrlCache = new Map<string, string>()

/**
 * Converte uma URL remota para data URL quando possível via fetch CORS,
 * garantindo nitidez e zero bloqueio de tainted canvas no html-to-image.
 * Retorna `null` se a origem bloquear CORS.
 */
export async function tryResolveCorsSafeDataUrl(url: string): Promise<string | null> {
  if (!url) return null
  if (url.startsWith('data:')) return url
  if (dataUrlCache.has(url)) return dataUrlCache.get(url)!

  // cdn.myanimelist.net não envia Access-Control-Allow-Origin,
  // evitando requisições CORS bloqueadas desnecessárias no console.
  if (url.includes('cdn.myanimelist.net')) {
    return null
  }

  try {
    const response = await fetch(url, { mode: 'cors', credentials: 'omit' })
    if (!response.ok) return null
    const blob = await response.blob()
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader()
      reader.onloadend = () => resolve(String(reader.result))
      reader.onerror = () => reject(new Error('blob read error'))
      reader.readAsDataURL(blob)
    })
    dataUrlCache.set(url, dataUrl)
    return dataUrl
  } catch {
    return null
  }
}

/**
 * Gera um pôster editorial em SVG (data URL) para fallback quando a capa
 * bloquear CORS ou não carregar.
 */
export function buildEditorialCoverFallback(
  title: string,
  volumeNumber?: number,
  dark = false,
): string {
  const safeTitle = title
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .slice(0, 42)
  const volLabel = volumeNumber ? `VOL. ${String(volumeNumber).padStart(2, '0')}` : 'TANKOBON'

  const bg = dark ? '#1B1B1F' : '#F4EFE6'
  const ink = dark ? '#F4EFE6' : '#141416'
  const guide = dark ? '#6A90C7' : '#4A6FA5'
  const muted = dark ? '#938E84' : '#6E6B64'

  const words = safeTitle.split(/\s+/)
  const lines: string[] = []
  let current = ''
  for (const w of words) {
    if ((current + ' ' + w).trim().length <= 14) {
      current = (current + ' ' + w).trim()
    } else {
      if (current) lines.push(current)
      current = w
    }
    if (lines.length === 3) break
  }
  if (current && lines.length < 4) lines.push(current)

  const titleSvg = lines
    .map(
      (line, idx) =>
        `<text x="300" y="${430 + idx * 62}" text-anchor="middle" font-family="Space Grotesk, sans-serif" font-weight="700" font-size="48" fill="${ink}">${line}</text>`,
    )
    .join('')

  const svg = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 900" width="600" height="900">
  <rect width="600" height="900" fill="${bg}"/>
  <rect x="28" y="28" width="544" height="844" fill="none" stroke="${ink}" stroke-width="4"/>
  <rect x="44" y="44" width="512" height="812" fill="none" stroke="${guide}" stroke-width="2" stroke-dasharray="6 6"/>
  <line x1="300" y1="70" x2="300" y2="830" stroke="${guide}" stroke-width="1.5" opacity="0.35"/>
  <line x1="70" y1="300" x2="530" y2="300" stroke="${guide}" stroke-width="1.5" opacity="0.35"/>
  <rect x="200" y="130" width="200" height="54" rx="8" fill="#4A6FA5"/>
  <text x="300" y="167" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-weight="600" font-size="26" fill="#FAF6EE" letter-spacing="2">${volLabel}</text>
  ${titleSvg}
  <text x="300" y="760" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="20" fill="${muted}" letter-spacing="3">MANGA HEAD ARCHIVE</text>
</svg>`.trim()

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}
