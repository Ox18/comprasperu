import { useEffect, useState } from 'react'
import { Heart } from '@phosphor-icons/react'
import { api, EMPTY_FILTERS, ProductCard, soles, Store } from '@/api'
import { ProductTile, TileSkeleton } from '@/components/ProductTile'
import { Button } from '@/components/ui/button'
import { useFavorites } from '@/favorites'

/** #/favoritos: lo guardado con el corazón, con cuánto bajó desde que se guardó. */
export function Favorites() {
  const { list } = useFavorites()
  const [items, setItems] = useState<ProductCard[] | null>(null)
  const [stores, setStores] = useState<Store[]>([])
  const ids = list.map((f) => String(f.id))
  useEffect(() => { api.stores().then(setStores).catch(() => {}) }, [])
  useEffect(() => {
    if (!ids.length) { setItems([]); return }
    api.products({ ...EMPTY_FILTERS, ids, page: 1 }).then((d) => setItems(d.items)).catch(() => setItems([]))
  }, [ids.join(',')])
  const storeBy = Object.fromEntries(stores.map((s) => [s.slug, s]))
  const saved = (items ?? []).reduce((acc, p) => {
    const f = list.find((x) => x.id === p.id)
    return acc + (f?.price && p.best_price && p.best_price < f.price ? f.price - p.best_price : 0)
  }, 0)

  return (
    <div className="max-w-6xl mx-auto px-4 py-10 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Mis favoritos</h1>
          <p className="text-muted-foreground">Se guardan en este navegador, sin crear cuenta. Te mostramos si bajaron desde que los guardaste.</p>
        </div>
        {saved > 0 && <span className="rounded-full bg-lime/40 px-4 py-2 text-sm font-medium">Bajaron {soles(saved)} en total</span>}
      </div>
      {items && !items.length ? (
        <div className="rounded-3xl border border-dashed py-16 text-center space-y-3">
          <Heart size={40} weight="duotone" className="mx-auto text-muted-foreground" />
          <p className="font-medium">Todavía no guardaste nada</p>
          <p className="text-sm text-muted-foreground">Toca el corazón de cualquier producto para seguir su precio.</p>
          <Button asChild variant="outline" className="rounded-full"><a href="#/">Ver ofertas</a></Button>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
          {items ? items.map((p) => <ProductTile key={p.id} product={p} stores={storeBy} />)
            : Array.from({ length: Math.min(ids.length || 4, 8) }, (_, i) => <TileSkeleton key={i} />)}
        </div>
      )}
    </div>
  )
}
