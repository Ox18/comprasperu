import { Wordmark } from '@/components/LogoMarks'

/** Logo elegido (2026-11-26, opción 4): «compras» con la «o» como punto lima con flecha que baja + «perú». */
export function Logo({ size = 22, light = false }: { size?: number; light?: boolean }) {
  return (
    <a href="#/" className="shrink-0" aria-label="Compras Perú, inicio">
      <Wordmark style="dot" size={size} light={light} />
    </a>
  )
}
