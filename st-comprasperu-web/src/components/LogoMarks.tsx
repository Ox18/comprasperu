// Propuestas de logo, ronda 2 (2026-11-26): más modernas. Geometría simple,
// minúsculas apretadas y un verde lima eléctrico como acento (estilo fintech/app).
// Se ven juntas en #/logos; la elegida pasa a Logo.tsx.

const LIME = '#c6f432'
const INK = '#0b0b0c'

/** 1 · Barras que bajan: tres barras redondeadas, la última (la más baja) en lima. */
export function MarkBars({ size = 36, dark = false }: { size?: number; dark?: boolean }) {
  const ink = dark ? '#fff' : INK
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden>
      <rect x="4" y="6" width="9" height="28" rx="4.5" fill={ink} />
      <rect x="15.5" y="13" width="9" height="21" rx="4.5" fill={ink} opacity=".55" />
      <rect x="27" y="21" width="9" height="13" rx="4.5" fill={LIME} />
    </svg>
  )
}

/** 2 · Orbe: círculo con degradado lima→esmeralda y una flecha que baja recortada en blanco. */
export function MarkOrb({ size = 36 }: { size?: number; dark?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden>
      <defs>
        <radialGradient id="orb" cx="30%" cy="25%" r="85%">
          <stop offset="0" stopColor={LIME} /><stop offset=".6" stopColor="#34d399" /><stop offset="1" stopColor="#047857" />
        </radialGradient>
      </defs>
      <circle cx="20" cy="20" r="18" fill="url(#orb)" />
      <path d="M13 13l13 13m0 0V16.5m0 9.5h-9.5" fill="none" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

/** 3 · Squircle de app: negro con «%» en lima, como el ícono de una app de finanzas. */
export function MarkSquircle({ size = 36, dark = false }: { size?: number; dark?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden>
      <path d="M20 1c13.5 0 19 5.5 19 19s-5.5 19-19 19S1 33.5 1 20 6.5 1 20 1Z" fill={dark ? '#1c1c1f' : INK} />
      <path d="M13.5 27.5l13-15" stroke={LIME} strokeWidth="3.4" strokeLinecap="round" />
      <circle cx="14" cy="14" r="3.4" fill={LIME} /><circle cx="26" cy="26" r="3.4" fill={LIME} />
    </svg>
  )
}

/** 4 · Sin ícono aparte: la «o» de «compras» es un punto lima con una flecha que baja. */
export function MarkNone() { return null }

export function ODot({ size }: { size: number }) {
  return (
    <svg width={size * 0.6} height={size * 0.6} viewBox="0 0 20 20" aria-hidden className="inline-block" style={{ verticalAlign: '-0.07em', margin: '0 0.03em' }}>
      <circle cx="10" cy="10" r="9.5" fill={LIME} />
      <path d="M6.8 6.8l6.4 6.4m0 0V8.4m0 4.8H8.4" fill="none" stroke={INK} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export const LOGO_OPTIONS = [
  { key: '1', name: 'Barras que bajan', Mark: MarkBars, word: 'lower' },
  { key: '2', name: 'Orbe con flecha', Mark: MarkOrb, word: 'lower' },
  { key: '3', name: 'Ícono de app %', Mark: MarkSquircle, word: 'lower' },
  { key: '4', name: 'Solo letras, la «o» es el ícono', Mark: MarkNone, word: 'dot' },
] as const

/** Nombre en minúsculas apretadas: «compras» fuerte + «perú» más suave. */
export function Wordmark({ style, size = 22, light = false }: { style: 'lower' | 'dot'; size?: number; light?: boolean }) {
  const ink = light ? 'text-white' : 'text-[#0b0b0c]'
  return (
    <span className={`font-bold tracking-[-0.055em] leading-none whitespace-nowrap ${ink}`} style={{ fontSize: size }}>
      {style === 'dot' ? <>c<ODot size={size} />mpras</> : 'compras'}
      <span className={`font-medium ${light ? 'text-white/50' : 'text-black/40'}`}>perú</span>
    </span>
  )
}
