import { CreditCard, ImageBroken, TrendDown } from '@phosphor-icons/react'
import { FavButton } from '@/components/FavButton'
import { useFavorites } from '@/favorites'
import { imgProps, ProductCard, soles, Store } from '@/api'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { StoreLogo } from '@/components/StoreLogo'
import { cn } from '@/lib/utils'

/** Tarjeta al estilo Compy: foto con aire, marca, nombre, precio, «Mejor precio en [logo]»,
 *  botón «Ver precios en N tiendas» y enlace directo a la tienda. */
export function ProductTile({ product: p, stores, compact = false }: {
  product: ProductCard; stores: Record<string, Store>; compact?: boolean
}) {
  const store = stores[p.best_store_slug ?? '']
  const fav = useFavorites().get(p.id)
  const live = p.id < 0 // viene directo de las tiendas (base caída): no tiene ficha, se abre en la tienda
  const link = live ? { href: p.best_url, target: '_blank', rel: 'noreferrer' } : { href: `#/producto/${p.id}` }
  const dropped = fav?.price && p.best_price && p.best_price < fav.price - 0.5 ? fav.price - p.best_price : 0
  return (
    <Card className={cn('group relative gap-0 p-0 overflow-hidden transition hover:shadow-lg hover:-translate-y-0.5',
      compact && 'w-[calc(50vw-1.6rem)] sm:w-72 shrink-0')}>
      <a {...link} className="absolute inset-0 z-0" aria-label={p.title} />
      <div className="relative h-32 sm:h-44 bg-white px-6 sm:px-12 pt-9 sm:pt-10 pb-1 sm:pb-2 grid place-items-center">
        {p.image_url
          ? <img {...imgProps(p.image_url)} alt="" loading="lazy" decoding="async"
              className="max-h-20 sm:max-h-28 max-w-[80%] sm:max-w-[70%] object-contain transition group-hover:scale-105" />
          : <ImageBroken size={32} weight="duotone" className="opacity-30" />}
        {p.best_discount_pct ? (
          <span className="absolute top-2.5 left-2.5 sm:top-3 sm:left-3 rounded-full bg-deal px-2 py-0.5 text-[11px] sm:text-xs font-semibold text-white tabular">
            -{p.best_discount_pct}%
          </span>
        ) : null}
        {!live && <FavButton id={p.id} price={p.best_price} className="absolute top-2.5 right-2.5 sm:top-3 sm:right-3 z-10" />}
      </div>
      <div className="flex flex-col items-center text-center gap-1 px-3 sm:px-5 pb-4 sm:pb-5 pt-1 sm:pt-2">
        <span className="text-[10px] sm:text-xs font-medium uppercase tracking-wide text-muted-foreground truncate max-w-full">{p.brand || ' '}</span>
        <h3 className="text-sm sm:text-base font-semibold leading-snug line-clamp-2 min-h-[2.5rem] sm:min-h-[2.75rem]">{p.title}</h3>
        <strong className="text-lg sm:text-xl font-semibold tabular mt-0.5 sm:mt-1">{soles(p.best_price)}</strong>
        {p.best_card_price && p.best_price && p.best_card_price < p.best_price && (
          <span className="flex items-center gap-1 text-xs sm:text-sm">
            <CreditCard size={15} weight="duotone" className="text-saving" />
            <b className="tabular">{soles(p.best_card_price)}</b>
            <span className="text-muted-foreground truncate max-w-28">con {p.best_card_name ?? 'tarjeta'}</span>
          </span>
        )}
        {dropped > 0 && (
          <span className="rounded-full bg-lime/40 px-2 py-0.5 text-xs font-medium">Bajó {soles(dropped)} desde que lo guardaste</span>
        )}
        <span className="flex items-center gap-1 sm:gap-1.5 text-xs sm:text-base font-medium whitespace-nowrap">
          <TrendDown size={16} weight="duotone" className="text-saving shrink-0" />
          {p.change_pct != null && p.change_pct <= -10
            ? `Bajó ${-p.change_pct}% en`
            : <><span className="sm:hidden">Mejor en</span><span className="hidden sm:inline">Mejor precio en</span></>}
          <StoreLogo store={store} size={26} />
        </span>
        <Button asChild className="relative z-10 w-full mt-2 sm:mt-3 rounded-xl h-9 sm:h-10 text-xs sm:text-sm px-2">
          {live ? <a {...link}>Comprar en {store?.name ?? 'tienda'}</a> : <a {...link}>
            <span className="sm:hidden">{p.offers_count > 1 ? `Ver ${p.offers_count} tiendas` : 'Ver precio'}</span>
            <span className="hidden sm:inline">{p.offers_count > 1 ? `Ver precios en ${p.offers_count} tiendas` : 'Ver precios en 1 tienda'}</span>
          </a>}
        </Button>
        {live && p.offers_count > 1 && (
          <span className="mt-1 text-xs sm:text-sm text-muted-foreground">El más barato de {p.offers_count} tiendas</span>
        )}
        {!live && p.best_url && (
          <a href={p.best_url} target="_blank" rel="noreferrer"
            className="relative z-10 mt-1 text-xs sm:text-sm font-medium underline underline-offset-4 hover:text-saving">
            Comprar en tienda
          </a>
        )}
      </div>
    </Card>
  )
}

export function TileSkeleton({ compact = false }: { compact?: boolean }) {
  return (
    <Card className={cn('gap-3 p-3 sm:p-5', compact && 'w-[calc(50vw-1.6rem)] sm:w-72 shrink-0')} aria-hidden>
      <Skeleton className="h-32 w-1/2 mx-auto" />
      <Skeleton className="h-3 w-16 mx-auto" /><Skeleton className="h-4 w-full" /><Skeleton className="h-6 w-24 mx-auto" />
      <Skeleton className="h-10 w-full" />
    </Card>
  )
}
