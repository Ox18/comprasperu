import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  ArrowDown, ArrowLeft, ArrowRight, Baby, BellRinging, Bicycle, Carrot, ChartLineDown, Couch, Desktop, Dress, Fire,
  Lightning, MagnifyingGlass, Package, Pill, Siren, Sneaker, Stack, TelegramLogo, Television, TrendDown, Wrench,
} from '@phosphor-icons/react'
import { api, Category, EMPTY_FILTERS, ProductCard, soles, Store } from '@/api'
import { ProductTile, TileSkeleton } from '@/components/ProductTile'
import { StoreLogo } from '@/components/StoreLogo'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { go, searchLink } from '@/nav'

// Ícono por categoría (Phosphor duotono).
const CAT_ICON: Record<string, typeof Package> = {
  tecnologia: Desktop, electrodomesticos: Television, calzado: Sneaker, moda: Dress, muebles: Couch, deportes: Bicycle,
  herramientas: Wrench, construccion: Wrench, bebes: Baby, salud: Pill, alimentos: Carrot, frutas_verduras: Carrot,
}
// Primero las categorías que más se comparan.
const CAT_ORDER = ['tecnologia', 'electrodomesticos', 'calzado', 'moda', 'muebles', 'deportes', 'herramientas', 'bebes', 'salud']

export function Landing() {
  const [stores, setStores] = useState<Store[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [q, setQ] = useState('')

  useEffect(() => {
    api.stores().then(setStores).catch(() => {})
    api.categories().then(setCategories).catch(() => {})
  }, [])
  const storeBySlug = Object.fromEntries(stores.map((s) => [s.slug, s]))
  const cats = [...categories].sort((a, b) =>
    (CAT_ORDER.indexOf(a.slug) + 1 || 99) - (CAT_ORDER.indexOf(b.slug) + 1 || 99))
  const famous = ['falabella', 'ripley', 'oechsle', 'plazavea', 'promart', 'tottus', 'wong', 'nike']
    .map((s) => storeBySlug[s]).filter(Boolean)

  return (
    <>
      <section className="relative overflow-hidden border-b isolate">
        <div aria-hidden className="absolute inset-0 -z-10 bg-[radial-gradient(60%_60%_at_50%_0%,oklch(0.95_0.05_160),transparent_70%)]" />
        <PriceLine />
        <PriceTags stores={storeBySlug} />
        <div aria-hidden className="absolute inset-0 -z-10 bg-[linear-gradient(to_right,oklch(0.93_0_0)_1px,transparent_1px),linear-gradient(to_bottom,oklch(0.93_0_0)_1px,transparent_1px)] bg-[size:48px_48px] [mask-image:radial-gradient(60%_60%_at_50%_30%,black,transparent)]" />
        <div className="max-w-6xl mx-auto px-4 pt-20 pb-16 md:pt-28 md:pb-20 text-center space-y-7">
          <span className="inline-flex items-center gap-2 rounded-full border bg-background/80 px-3 py-1 text-xs font-medium shadow-sm">
            <span className="size-2 rounded-full bg-lime ring-2 ring-lime/30" /> Precios de {stores.length || 'muchas'} tiendas, actualizados cada día
          </span>
          <h1 className="text-4xl md:text-6xl font-semibold tracking-tight leading-[1.05]">
            Consigue siempre<br />el <span className="relative whitespace-nowrap"><span className="absolute inset-x-0 bottom-[0.08em] h-[0.32em] -z-10 rounded-full bg-lime/80" />mejor precio</span>
          </h1>
          <p className="text-lg text-muted-foreground max-w-xl mx-auto">
            Compara el mismo producto en todas las tiendas y mira su historial antes de comprar.
          </p>
          <form role="search" className="max-w-xl mx-auto flex items-center gap-2 rounded-full border bg-background p-1.5 pl-5 shadow-lg shadow-black/5 focus-within:ring-2 ring-ring/30"
            onSubmit={(e) => { e.preventDefault(); go(searchLink({ q: q.trim() })) }}>
            <MagnifyingGlass size={20} weight="duotone" className="text-muted-foreground shrink-0" />
            <input type="search" className="flex-1 min-w-0 bg-transparent outline-none" placeholder="iPhone 17, televisor 65, freidora…"
              value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar productos" />
            <Button className="rounded-full px-6 h-10">Comparar</Button>
          </form>
          {famous.length > 0 && (
            <div className="flex items-center justify-center gap-3 text-sm text-muted-foreground">
              <div className="flex -space-x-1">
                {famous.map((s) => <StoreLogo key={s.slug} store={s} size={34} className="ring-2 ring-background shadow-sm" />)}
              </div>
              Falabella, Ripley, Oechsle y {Math.max(0, stores.length - 3)} tiendas más
            </div>
          )}
        </div>
      </section>

      {cats.length > 0 && (
        <section className="max-w-6xl mx-auto px-4 mt-12">
          <div className="flex gap-3 overflow-x-auto scroll-row pb-1">
            {cats.map((c) => {
              const Icon = CAT_ICON[c.slug] ?? Package
              return (
                <a key={c.slug} href={searchLink({ categories: c.slug, sort: 'oferta' })}
                  className="flex flex-col items-center gap-2 rounded-2xl border bg-card px-5 py-4 shrink-0 text-sm font-medium hover:bg-muted transition">
                  <Icon size={28} weight="duotone" className="text-saving" />
                  <span className="whitespace-nowrap">{c.name}</span>
                </a>
              )
            })}
          </div>
        </section>
      )}

      <Shelf title="Ofertas de Cyber" subtitle="Las mejores ofertas que verás hoy" icon={<Lightning weight="duotone" />}
        more={searchLink({ categories: 'tecnologia,electrodomesticos', top: '1', sort: 'oferta' })}
        load={() => api.products({ ...EMPTY_FILTERS, categories: ['tecnologia', 'electrodomesticos'], top: true, sort: 'oferta', min_price: 100 })}
        stores={storeBySlug} />
      <Shelf title="Posibles errores de precio" subtitle="Más baratos que en otras tiendas o con descuentos enormes pero creíbles"
        icon={<Siren weight="duotone" />} more={searchLink({ errores: '1', sort: 'oferta' })}
        load={() => api.products({ ...EMPTY_FILTERS, errores: true, sort: 'oferta' })} stores={storeBySlug} />
      <Shelf title="Top ofertas" subtitle="Los descuentos más grandes del día" icon={<Fire weight="duotone" />}
        more={searchLink({ top: '1', sort: 'oferta' })}
        load={() => api.products({ ...EMPTY_FILTERS, top: true, sort: 'oferta', min_price: 30 })} stores={storeBySlug} />
      <Shelf title="Bajaron hoy" subtitle="Hoy cuestan menos que ayer" icon={<ArrowDown weight="duotone" />}
        more={searchLink({ bajaron: '1' })} load={() => api.products({ ...EMPTY_FILTERS, bajaron: true })} stores={storeBySlug} />
      <Shelf title="Compara entre tiendas" subtitle="El mismo producto en varias tiendas" icon={<Stack weight="duotone" />}
        more={searchLink({ multi: '1' })}
        load={() => api.products({ ...EMPTY_FILTERS, multi: true, discount: true, sort: 'oferta', min_price: 30 })} stores={storeBySlug} />

      <section className="max-w-6xl mx-auto px-4 mt-20">
        <h2 className="text-2xl font-semibold tracking-tight mb-6">Cómo funciona</h2>
        <div className="grid gap-4 md:grid-cols-3">
          {([
            [MagnifyingGlass, 'Busca', 'Escribe lo que quieres y lo buscamos en todas las tiendas a la vez.'],
            [ChartLineDown, 'Compara', 'Mira el precio en cada tienda, el precio con tarjeta y su historial.'],
            [BellRinging, 'Te avisamos', 'Deja tu precio objetivo y te escribimos por Telegram cuando baje.'],
          ] as const).map(([Icon, title, text]) => (
            <Card key={title} className="bg-muted/40 shadow-none">
              <CardContent className="space-y-3">
                <span className="grid size-11 place-items-center rounded-xl bg-background border"><Icon size={24} weight="duotone" className="text-saving" /></span>
                <h3 className="font-semibold text-lg">{title}</h3>
                <p className="text-sm text-muted-foreground">{text}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      <section className="max-w-6xl mx-auto px-4 mt-12">
        <div className="rounded-3xl bg-foreground text-background p-8 md:p-10 flex flex-col md:flex-row md:items-center gap-6">
          <TelegramLogo size={44} weight="duotone" className="shrink-0" />
          <div className="flex-1">
            <h2 className="text-2xl font-semibold tracking-tight">Recibe las ofertas al instante</h2>
            <p className="opacity-70 mt-1">Únete a nuestro grupo de Telegram: ofertas por porcentaje, por rango de precio y un resumen cada día.</p>
          </div>
          <Button variant="secondary" className="rounded-full h-11 px-6" asChild>
            <a href="https://t.me/" target="_blank" rel="noreferrer">Unirme al grupo</a>
          </Button>
        </div>
      </section>
    </>
  )
}

/** Carrusel horizontal con flechas, como en Compy. Se oculta si no hay productos. */
function Shelf({ title, subtitle, icon, more, load, stores }: {
  title: string; subtitle: string; icon: ReactNode; more: string
  load: () => Promise<{ items: ProductCard[] }>; stores: Record<string, Store>
}) {
  const [items, setItems] = useState<ProductCard[] | null>(null)
  const row = useRef<HTMLDivElement>(null)
  useEffect(() => { load().then((d) => setItems(d.items)).catch(() => setItems([])) }, [])
  if (items && !items.length) return null
  const scroll = (dir: number) => row.current?.scrollBy({ left: dir * row.current.clientWidth * 0.8, behavior: 'smooth' })
  return (
    <section className="max-w-6xl mx-auto px-4 mt-16">
      <div className="flex items-end justify-between gap-4 mb-6">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight flex items-center gap-2 [&_svg]:size-6 [&_svg]:text-saving">{icon} {title}</h2>
          <p className="text-muted-foreground">{subtitle}</p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <a href={more} className="text-sm font-medium underline underline-offset-4 mr-2 hidden sm:inline">Ver todas</a>
          <Button variant="secondary" size="icon" className="rounded-full" onClick={() => scroll(-1)} aria-label="Anteriores"><ArrowLeft /></Button>
          <Button variant="secondary" size="icon" className="rounded-full" onClick={() => scroll(1)} aria-label="Siguientes"><ArrowRight /></Button>
        </div>
      </div>
      <div ref={row} className="flex gap-5 overflow-x-auto scroll-row pb-4 -mx-1 px-1">
        {items
          ? items.map((p) => <ProductTile key={p.id} product={p} stores={stores} compact />)
          : Array.from({ length: 4 }, (_, i) => <TileSkeleton key={i} compact />)}
      </div>
    </section>
  )
}

/** Fondo: una línea de precio grande y suave que baja, con un punto verde que late al final. */
function PriceLine() {
  const d = 'M0 120 H180 V150 H330 V95 H470 V210 H640 V185 H800 V260 H980 V245 H1130 V330 H1300 V315 H1440'
  return (
    <svg aria-hidden viewBox="0 0 1440 420" preserveAspectRatio="none"
      className="absolute inset-x-0 bottom-0 h-[45%] w-full -z-10 [mask-image:radial-gradient(ellipse_32%_80%_at_50%_45%,transparent_55%,black_80%)]">
      <defs>
        <linearGradient id="heroFill" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="var(--color-saving)" stopOpacity=".06" />
          <stop offset="100%" stopColor="var(--color-saving)" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${d} V420 H0Z`} fill="url(#heroFill)" />
      <path d={d} fill="none" stroke="var(--color-saving)" strokeOpacity=".16" strokeWidth="2.5" vectorEffect="non-scaling-stroke"
        strokeDasharray="2600" strokeDashoffset="2600" className="animate-[draw_2.4s_ease-out_forwards]" />
    </svg>
  )
}

// Dónde va cada etiqueta (alrededor del texto, nunca encima) y qué muestra.
const TAG_SPOTS = [
  'left-[4%] top-[20%] -rotate-3', 'left-[3%] bottom-[16%] rotate-2',
  'right-[4%] top-[18%] rotate-3', 'right-[3%] bottom-[14%] -rotate-2',
]

/** Etiquetas de precio reales del día, sueltas y semitransparentes: precio antes/ahora,
 *  descuento, «Bajó hoy» y «Mejor precio en [tienda]». */
function PriceTags({ stores }: { stores: Record<string, Store> }) {
  const [items, setItems] = useState<ProductCard[]>([])
  useEffect(() => {
    api.products({ ...EMPTY_FILTERS, top: true, sort: 'oferta', min_price: 150, categories: ['tecnologia', 'electrodomesticos'] })
      .then((d) => setItems(d.items.slice(0, TAG_SPOTS.length))).catch(() => {})
  }, [])
  const pill = 'inline-flex items-center gap-2 rounded-full border border-black/5 bg-background/80 px-3.5 py-2 text-sm shadow-lg shadow-black/[0.04] whitespace-nowrap'
  return (
    <div aria-hidden className="absolute inset-0 -z-10 hidden lg:block pointer-events-none">
      {items.map((p, i) => {
        const before = p.best_price && p.best_discount_pct ? p.best_price / (1 - p.best_discount_pct / 100) : null
        const store = stores[p.best_store_slug ?? '']
        const name = p.title.split(' ').slice(0, 3).join(' ')
        const kind = [0, 1, 2, 1][i]
        return (
          <div key={p.id} className={`absolute ${TAG_SPOTS[i]} opacity-0 animate-[floatIn_.7s_ease-out_forwards]`}
            style={{ animationDelay: `${300 + i * 140}ms` }}>
            <div className="animate-[bob_7s_ease-in-out_infinite] pointer-events-auto opacity-75 blur-[1.5px] transition duration-300 hover:blur-none hover:opacity-100 hover:scale-105" style={{ animationDelay: `${i * -1.2}s` }}>
              {kind === 0 && (
                <span className={pill}>
                  <span className="text-muted-foreground max-w-32 truncate">{name}</span>
                  {before && <s className="text-muted-foreground/70 tabular">{soles(Math.round(before))}</s>}
                  <b className="tabular">{soles(p.best_price)}</b>
                </span>
              )}
              {kind === 1 && (
                <span className={pill}>
                  <span className="rounded-full bg-deal px-2 py-0.5 text-xs font-semibold text-white">-{p.best_discount_pct}%</span>
                  <span className="text-muted-foreground max-w-36 truncate">{name}</span>
                </span>
              )}
              {kind === 2 && (
                <span className={pill}>
                  <TrendDown size={16} weight="bold" className="text-saving" />
                  <span>Mejor precio en</span>
                  {store ? <StoreLogo store={store} size={22} /> : null}
                  <b>{store?.name}</b>
                </span>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}
