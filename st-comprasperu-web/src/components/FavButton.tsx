import { Heart } from '@phosphor-icons/react'
import { toggleFavorite, useFavorites } from '@/favorites'
import { cn } from '@/lib/utils'

/** Corazón que sí guarda (en este navegador). */
export function FavButton({ id, price, className, label = false }: { id: number; price: number | null; className?: string; label?: boolean }) {
  const { has } = useFavorites()
  const on = has(id)
  return (
    <button type="button" aria-pressed={on} aria-label={on ? 'Quitar de favoritos' : 'Guardar en favoritos'}
      onClick={(e) => { e.preventDefault(); e.stopPropagation(); toggleFavorite(id, price) }}
      className={cn('inline-flex items-center gap-1.5 transition active:scale-90', on ? 'text-deal' : 'text-foreground/50 hover:text-foreground', className)}>
      <Heart size={22} weight={on ? 'fill' : 'duotone'} />
      {label && <span className="text-sm font-medium text-foreground">{on ? 'Guardado' : 'Guardar'}</span>}
    </button>
  )
}
