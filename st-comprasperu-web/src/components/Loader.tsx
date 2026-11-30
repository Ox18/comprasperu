import { useEffect, useState } from 'react'
import { onPending } from '@/api'

// Letras del logo («o» = punto animado); las de «perú» van suaves.
const LETTERS: [string, boolean][] = [...[...'compras'].map((c): [string, boolean] => [c, false]), ...[...'perú'].map((c): [string, boolean] => [c, true])]
const LIME = '#c6f432'
const INK = '#0b0b0c'

/** La «o» del logo: la flecha se dibuja sola, el punto respira y suelta ondas. */
function AnimatedDot({ size }: { size: number }) {
  return (
    <span className="relative inline-grid place-items-center align-[-0.07em] mx-[0.03em]" style={{ width: size, height: size }}>
      <span className="absolute inset-0 -z-10 rounded-full bg-lime animate-[ripple_1.8s_cubic-bezier(.2,.6,.3,1)_infinite]" />
      <span className="absolute inset-0 -z-10 rounded-full bg-lime animate-[ripple_1.8s_cubic-bezier(.2,.6,.3,1)_.9s_infinite]" />
      <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden className="relative animate-[breathe_1.8s_ease-in-out_infinite]">
        <circle cx="10" cy="10" r="9.5" fill={LIME} />
        <path pathLength={1} className="animate-[drawArrow_1.8s_cubic-bezier(.65,0,.35,1)_infinite]" strokeDasharray="1"
          d="M6.8 6.8l6.4 6.4m0 0V8.4m0 4.8H8.4" fill="none" stroke={INK} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  )
}

/** Cargador de página: logo animado al centro (las letras hacen una ola y la «o» dibuja su flecha), sobre un fondo semitransparente que cubre toda la pantalla.
 *  Sale solo si la carga pasa de 250 ms (no parpadea) y anima solo transform/opacity/stroke (liviano). */
export function Loader() {
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined
    const off = onPending((n) => {
      clearTimeout(timer)
      if (n > 0) timer = setTimeout(() => setBusy(true), 250)
      else setBusy(false)
    })
    return () => { off(); clearTimeout(timer) }
  }, [])
  if (!busy) return null
  const size = 30
  return (
    <div role="status" aria-live="polite" className="fixed inset-0 z-50 animate-[fadeIn_.25s_ease-out]">
      <div className="absolute inset-0 grid place-items-center bg-background/75">
        <div className="flex flex-col items-center gap-5 animate-[popIn_.35s_cubic-bezier(.2,.9,.3,1.2)]">
          <span className="relative isolate font-bold tracking-[-0.055em] leading-none whitespace-nowrap text-[#0b0b0c]" style={{ fontSize: size * 1.6 }} aria-label="Compras Perú">
            {LETTERS.map(([ch, soft], i) => (
              <span key={i} className={`inline-block animate-[letterWave_1.6s_cubic-bezier(.45,0,.25,1)_infinite] ${soft ? 'font-medium text-black/40' : ''}`}
                style={{ animationDelay: `${i * 0.07}s` }}>
                {ch === 'o' ? <AnimatedDot size={size} /> : ch}
              </span>
            ))}
          </span>
          <span className="text-sm font-medium text-foreground/70">Buscando los mejores precios</span>
        </div>
      </div>
    </div>
  )
}
