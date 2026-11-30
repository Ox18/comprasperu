import { useEffect, useState } from 'react'
import { onPending } from '@/api'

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

/** Cargador de página: barra fina arriba + tarjeta con el logo animado sobre un fondo semitransparente.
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
      <div className="absolute inset-x-0 top-0 h-[3px] overflow-hidden bg-lime/20">
        <span className="absolute inset-y-0 w-1/3 bg-lime animate-[slideBar_1.2s_cubic-bezier(.4,0,.2,1)_infinite]" />
      </div>
      <div className="absolute inset-0 grid place-items-center bg-background/55">
        <div className="flex flex-col items-center gap-5 rounded-3xl border bg-background px-10 py-8 shadow-2xl shadow-black/10 animate-[popIn_.35s_cubic-bezier(.2,.9,.3,1.2)]">
          <span className="relative isolate font-bold tracking-[-0.055em] leading-none whitespace-nowrap text-[#0b0b0c]" style={{ fontSize: size * 1.6 }}>
            c<AnimatedDot size={size} />mpras<span className="font-medium text-black/40">perú</span>
          </span>
          <div className="relative h-1 w-44 overflow-hidden rounded-full bg-muted">
            <span className="absolute inset-y-0 w-1/2 rounded-full bg-lime animate-[slideBar_1.2s_cubic-bezier(.4,0,.2,1)_infinite]" />
          </div>
          <span className="text-sm text-muted-foreground">Buscando los mejores precios</span>
        </div>
      </div>
    </div>
  )
}
