import { useState } from 'react'
import type { Store } from '@/api'
import { cn } from '@/lib/utils'

/** Logo de la tienda (su ícono web) ocupando todo el círculo, como en Compy; si no carga, la inicial. */
export function StoreLogo({ store, size = 22, className }: { store?: Store; size?: number; className?: string }) {
  const [failed, setFailed] = useState(false)
  if (!store) return null
  const host = store.host?.replace(/^https?:\/\//, '').replace(/\/.*$/, '')
  const box = cn('inline-grid place-items-center shrink-0 rounded-full overflow-hidden bg-white', className)
  if (!host || failed) {
    return (
      <span className={cn(box, 'bg-foreground text-background font-semibold')} title={store.name}
        style={{ width: size, height: size, fontSize: size * 0.45 }}>{store.name[0]}</span>
    )
  }
  return (
    <span className={box} style={{ width: size, height: size }} title={store.name}>
      <img src={`https://www.google.com/s2/favicons?domain=${host}&sz=128`} alt={store.name}
        className="size-full object-cover" onError={() => setFailed(true)} />
    </span>
  )
}
