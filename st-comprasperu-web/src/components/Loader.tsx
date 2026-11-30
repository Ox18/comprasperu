import { useEffect, useState } from 'react'
import { onPending } from '@/api'
import { ODot } from '@/components/LogoMarks'

/** Cargador de toda la página: fondo semitransparente y la «o» del logo latiendo dentro de un aro que gira.
 *  Aparece solo si la carga pasa de 250 ms (así no parpadea) y usa solo transform/opacity (no pesa al hacer scroll). */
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
  return (
    <div role="status" aria-live="polite"
      className="fixed inset-0 z-50 grid place-items-center bg-background/60 animate-[fadeIn_.2s_ease-out]">
      <div className="flex flex-col items-center gap-4">
        <div className="relative size-24 grid place-items-center">
          <span className="absolute inset-0 rounded-full border-4 border-lime/25 border-t-lime animate-spin [animation-duration:.9s]" />
          <span className="animate-[pulseDot_1.1s_ease-in-out_infinite]"><ODot size={80} /></span>
        </div>
        <span className="text-sm font-medium text-foreground/70">Cargando precios…</span>
      </div>
    </div>
  )
}
