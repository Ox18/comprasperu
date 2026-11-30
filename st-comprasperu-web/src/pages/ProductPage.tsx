import { useEffect, useRef, useState } from 'react'
import {
  ArrowSquareOut, ArrowsClockwise, Clock, Info, ShieldCheck, Warning, BellRinging, CheckCircle, ChartLine, CircleNotch, CreditCard, Equals, MagnifyingGlass,
  Package, Storefront, TrendDown, TrendUp,
} from '@phosphor-icons/react'
import { api, Comparison, imgProps, Offer, ProductDetail, soles, Store } from '@/api'
import { PriceChart } from '@/components/PriceChart'
import { StoreLogo } from '@/components/StoreLogo'
import { Badge } from '@/components/ui/badge'
import {
  Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator,
} from '@/components/ui/breadcrumb'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { FavButton } from '@/components/FavButton'

const LEVEL = {
  bajo: [TrendDown, 'Ahora el mejor precio está ', 'más bajo de lo normal', 'text-saving'],
  habitual: [Equals, 'Ahora el mejor precio está ', 'en su nivel habitual', 'text-foreground'],
  alto: [TrendUp, 'Ahora el mejor precio está ', 'más alto de lo normal', 'text-deal'],
} as const

type Row = Offer & { byName?: boolean; matchedTitle?: string }

const pct = (price: number | null, list: number | null) =>
  price && list && list > price ? Math.round((1 - price / list) * 100) : null

const ago = (iso: string) => {
  const min = Math.round((Date.now() - new Date(iso).getTime()) / 60000)
  if (min < 1) return 'hace un momento'
  if (min < 60) return `hace ${min} min`
  const h = Math.round(min / 60)
  return h < 24 ? `hace ${h} h` : `hace ${Math.round(h / 24)} d`
}

export function ProductPage({ id }: { id: number }) {
  const [p, setP] = useState<ProductDetail>()
  const [cmp, setCmp] = useState<Comparison>()
  const [stores, setStores] = useState<Store[]>([])
  const [error, setError] = useState('')
  const buyRef = useRef<HTMLDivElement>(null)
  const [stuck, setStuck] = useState(false)

  // La barra fija aparece cuando el botón «Comprar» sale de la pantalla al bajar.
  useEffect(() => {
    const el = buyRef.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => setStuck(!e.isIntersecting && e.boundingClientRect.top < 0), { rootMargin: '-64px 0px 0px 0px' })
    io.observe(el)
    return () => io.disconnect()
  })

  useEffect(() => {
    api.product(id).then(setP).catch((e) => setError(String(e)))
    api.stores().then(setStores).catch(() => {})
  }, [id])

  // Comparación en otras tiendas: lo guardado al instante; si se está buscando en
  // segundo plano, se vuelve a preguntar cada 3 s y al terminar se refresca la ficha.
  const loadCompare = (refresh = false) => {
    let stop = false
    const tick = (first: boolean) => api.compare(id, first && refresh).then((c) => {
      if (stop) return
      setCmp(c)
      if (c.status === 'running') setTimeout(() => tick(false), 3000)
      else if (!first) api.product(id).then(setP).catch(() => {})
    }).catch(() => {})
    tick(true)
    return () => { stop = true }
  }
  useEffect(() => loadCompare(), [id])

  if (error) return <div className="max-w-5xl mx-auto px-4 py-10 text-deal">{error}</div>
  if (!p) return (
    <div className="max-w-5xl mx-auto px-4 py-10 grid md:grid-cols-[340px_1fr] gap-10">
      <Skeleton className="aspect-square rounded-2xl" />
      <div className="space-y-4"><Skeleton className="h-7 w-3/4" /><Skeleton className="h-10 w-40" /><Skeleton className="h-40 w-full" /></div>
    </div>
  )

  const storeBy = Object.fromEntries(stores.map((s) => [s.slug, s]))
  const own = new Set(p.offers.map((o) => o.store_slug))
  const rows: Row[] = [
    ...p.offers,
    ...(cmp?.matches ?? []).filter((m) => !own.has(m.store_slug)).map((m) => ({
      ...m, byName: true, matchedTitle: m.title, discount_pct: pct(m.price, m.list_price),
    })),
  ].sort((a, b) => (Number(!a.in_stock) - Number(!b.in_stock)) || (a.price ?? 1e9) - (b.price ?? 1e9))
  const best = rows[0]
  const prices = rows.filter((o) => o.in_stock && o.price).map((o) => o.price!)
  const saving = prices.length > 1 ? Math.max(...prices) - Math.min(...prices) : 0
  const level = p.price_level ? LEVEL[p.price_level] : null
  const searching = cmp?.status === 'running'
  const nameOf = (slug?: string) => storeBy[slug ?? '']?.name ?? slug

  return (
    <article className="max-w-5xl mx-auto px-4 py-6 space-y-10">
      <StickyBar show={stuck} title={p.title} image={p.image_url} price={best?.price ?? p.best_price}
        discount={best?.discount_pct ?? null} url={best?.url} />
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem><BreadcrumbLink href="#/">Inicio</BreadcrumbLink></BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbLink href={lastSearch()} onClick={(e) => { if (history.length > 1) { e.preventDefault(); history.back() } }}>Resultados</BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem><BreadcrumbPage className="truncate max-w-56">{p.title}</BreadcrumbPage></BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      <div className="grid md:grid-cols-[minmax(0,340px)_1fr] gap-10 items-start">
        <div className="space-y-4 md:sticky md:top-24">
          <figure className="rounded-2xl border bg-white h-56 sm:h-auto sm:aspect-square p-6 sm:p-10 overflow-hidden">
            {p.image_url && <img {...imgProps(p.image_url)} alt={p.title} className="h-full w-full object-contain" />}
          </figure>
          <Summary rows={rows.length} lowest={lowestEver(p)} current={best?.price ?? p.best_price}
            level={p.price_level} checkedAt={cmp?.checked_at ?? null} />
        </div>

        <div className="space-y-6 min-w-0">
          <div className="space-y-1.5">
            <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{p.brand}</span>
            <h1 className="text-xl sm:text-2xl font-semibold tracking-tight leading-snug">{p.title}</h1>
          </div>

          <div className="space-y-3">
            <span className="inline-flex items-center gap-2 rounded-full bg-saving/10 text-saving px-3 py-1 text-sm font-medium">
              <TrendDown size={16} weight="duotone" />
              {saving > 0 ? `Ahorras ${soles(saving)} en` : 'Mejor precio en'} <StoreLogo store={storeBy[best?.store_slug ?? '']} size={20} /> {nameOf(best?.store_slug)}
            </span>
            <div className="flex items-baseline gap-3 flex-wrap">
              <span className="text-3xl sm:text-4xl font-semibold tracking-tight tabular">{soles(best?.price ?? p.best_price)}</span>
              {best?.list_price && best.discount_pct ? <>
                <s className="text-muted-foreground tabular">{soles(best.list_price)}</s>
                <Badge className={best.list_seen === false ? 'bg-muted text-muted-foreground rounded-full line-through' : 'bg-deal text-white rounded-full'}>-{best.discount_pct}%</Badge>
                {best.list_seen === false && <span className="text-xs text-amber-700 flex items-center gap-1"><Warning size={13} weight="fill" /> «antes» inflado</span>}
              </> : null}
            </div>
            {level && (() => {
              const [Icon, pre, strong, color] = level
              return <p className="text-sm text-muted-foreground flex items-center gap-1.5"><Icon size={16} weight="duotone" className={color} />{pre}<b className={color}>{strong}</b>.</p>
            })()}
          </div>

          {p.verdict && <Verdict v={p.verdict} />}

          <div ref={buyRef} className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2">
            {best && (
              <Button asChild size="lg" className="rounded-xl col-span-2">
                <a href={best.url} target="_blank" rel="noreferrer">Comprar por {soles(best.price)} <ArrowSquareOut weight="duotone" /></a>
              </Button>
            )}
            <Button variant="outline" size="lg" className="rounded-xl"
              onClick={() => document.getElementById('historial')?.scrollIntoView({ behavior: 'smooth' })}>
              <ChartLine weight="duotone" /> Ver historial
            </Button>
            <Button variant="outline" size="lg" className="rounded-xl" asChild>
              <span><FavButton id={p.id} price={best?.price ?? p.best_price} label /></span>
            </Button>
          </div>

          <section id="precios" className="space-y-3 scroll-mt-36">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-semibold">Otras opciones <span className="text-muted-foreground font-normal">· {rows.length} {rows.length === 1 ? 'tienda' : 'tiendas'}</span></h2>
              <CompareStatus cmp={cmp} onRefresh={() => loadCompare(true)} />
            </div>
            <div className="rounded-2xl border overflow-hidden text-sm">
              <div className="grid grid-cols-[1fr_auto] sm:grid-cols-[1fr_6.5rem_7.5rem] gap-3 px-3 sm:px-4 py-2.5 bg-muted/50 text-xs font-medium text-muted-foreground">
                <span>Tienda</span><span className="text-right">Precio</span><span className="text-right hidden sm:block">Precio especial</span>
              </div>
              {rows.map((o, i) => (
                <a key={o.store_slug + o.url} href={o.url} target="_blank" rel="noreferrer"
                  className={`grid grid-cols-[1fr_auto] sm:grid-cols-[1fr_6.5rem_7.5rem] gap-3 items-center px-3 sm:px-4 py-3 border-t hover:bg-muted/40 transition ${o.in_stock ? '' : 'opacity-50'}`}>
                  <span className="min-w-0 flex items-center gap-2.5">
                    <StoreLogo store={storeBy[o.store_slug]} size={28} />
                    <span className="min-w-0">
                      <span className="font-medium flex items-center gap-1.5">{nameOf(o.store_slug)}
                        <ArrowSquareOut size={12} className="text-muted-foreground" /></span>
                      <span className="flex flex-wrap gap-1 mt-0.5">
                        {i === 0 && <Badge variant="secondary" className="bg-saving/10 text-saving text-[10px] px-1.5 py-0">Mejor precio</Badge>}
                        {o.byName && (
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Badge variant="outline" className="text-[10px] px-1.5 py-0"><MagnifyingGlass size={10} /> por nombre</Badge>
                            </TooltipTrigger>
                            <TooltipContent>{o.matchedTitle}</TooltipContent>
                          </Tooltip>
                        )}
                        {!o.in_stock && <Badge variant="outline" className="text-[10px] px-1.5 py-0"><Package size={10} /> sin stock</Badge>}
                      </span>
                    </span>
                  </span>
                  <span className="text-right">
                    <b className="font-semibold tabular">{soles(o.price)}</b>
                    {o.discount_pct ? (
                      <span className="flex items-center justify-end gap-1 text-xs tabular">
                        <span className={o.list_seen === false ? 'text-muted-foreground line-through' : 'text-deal'}>-{o.discount_pct}%</span>
                        <ListBadge o={o} />
                      </span>
                    ) : null}
                    {o.card_price && (
                      <span className="sm:hidden flex items-center justify-end gap-1 text-xs tabular text-saving">
                        <CreditCard size={12} weight="duotone" />{soles(o.card_price)}
                      </span>
                    )}
                  </span>
                  <span className="text-right hidden sm:block">
                    {o.card_price
                      ? <><b className="font-semibold tabular inline-flex items-center gap-1"><CreditCard size={14} weight="duotone" className="text-saving" />{soles(o.card_price)}</b>
                          <span className="block text-xs text-muted-foreground truncate">{o.card_name}</span></>
                      : <span className="text-muted-foreground">—</span>}
                  </span>
                </a>
              ))}
              {searching && (
                <div className="px-4 py-3 border-t flex items-center gap-2 text-xs text-muted-foreground">
                  <CircleNotch size={14} className="animate-spin" /> Buscando este producto en otras tiendas…
                </div>
              )}
            </div>
          </section>
        </div>
      </div>

      <section id="historial" className="scroll-mt-36">
        <PriceChart points={p.history} />
      </section>

      <AlertForm productId={p.id} bestPrice={best?.price ?? p.best_price} />
    </article>
  )
}

/** «¿Comprar ahora o esperar?», con color según la respuesta. */
function Verdict({ v }: { v: NonNullable<ProductDetail['verdict']> }) {
  const look = {
    comprar: ['bg-lime/30 border-lime', ShieldCheck, 'text-foreground'],
    esperar: ['bg-amber-50 border-amber-200', Clock, 'text-amber-700'],
    normal: ['bg-muted/50 border-border', Info, 'text-muted-foreground'],
    pocos_datos: ['bg-muted/50 border-border', Info, 'text-muted-foreground'],
  }[v.kind]
  const [box, Icon, color] = look as [string, typeof Info, string]
  return (
    <div className={`rounded-2xl border p-4 flex gap-3 ${box}`}>
      <Icon size={24} weight="duotone" className={`shrink-0 ${color}`} />
      <div>
        <p className="font-semibold">{v.title}</p>
        <p className="text-sm text-muted-foreground">{v.text}</p>
      </div>
    </div>
  )
}

/** ¿El «antes» de la tienda es real o inflado? (Compy no lo dice.) */
function ListBadge({ o }: { o: Row }) {
  if (o.list_seen == null || !o.list_price) return null
  const fake = o.list_seen === false
  const why = fake
    ? o.list_reason === 'tiendas'
      ? `Dice «antes ${soles(o.list_price)}», pero ninguna tienda lo cobra ni cerca de ese precio. El descuento real es menor.`
      : `Lo seguimos hace una semana o más y nunca costó ${soles(o.list_price)} en esta tienda.`
    : `Sí lo vimos a ${soles(o.max_seen ?? o.list_price)}: el «antes» es real.`
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className={`inline-flex items-center gap-0.5 whitespace-nowrap rounded-full px-1.5 text-[10px] font-medium ${fake ? 'bg-amber-100 text-amber-800' : 'bg-lime/40 text-foreground'}`}>
          {fake ? <><Warning size={10} weight="fill" /> antes inflado</> : <><ShieldCheck size={10} weight="fill" /> antes real</>}
        </span>
      </TooltipTrigger>
      <TooltipContent className="max-w-64">{why}</TooltipContent>
    </Tooltip>
  )
}

const lowestEver = (p: ProductDetail) => {
  const v = p.history.map((h) => h.best_price).filter((x): x is number => x != null)
  return v.length ? Math.min(...v) : p.best_price
}

/** La última lista que vio (con sus filtros), para el enlace «Resultados». */
const lastSearch = () => { try { return sessionStorage.getItem('lastSearch') || '#/buscar' } catch { return '#/buscar' } }

const jump = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' })

/** Barra que baja desde el encabezado al pasar el precio: foto, nombre, precio, accesos y «Comprar». */
function StickyBar({ show, title, image, price, discount, url }: {
  show: boolean; title: string; image: string; price: number | null; discount: number | null; url?: string
}) {
  return (
    <div aria-hidden={!show}
      className={`hidden md:block fixed inset-x-0 top-16 z-20 border-b bg-background transition duration-300 ${show ? 'translate-y-0 opacity-100' : '-translate-y-full opacity-0 pointer-events-none'}`}>
      <div className="max-w-5xl mx-auto px-4 h-16 flex items-center gap-4">
        {image && <img {...imgProps(image)} alt="" className="size-10 rounded-lg border bg-white object-contain p-1" />}
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium truncate">{title}</p>
          <nav className="hidden sm:flex gap-4 text-xs text-muted-foreground">
            {[['precios', 'Precios'], ['historial', 'Historial'], ['alerta', 'Alerta']].map(([id, label]) => (
              <button key={id} className="hover:text-foreground" onClick={() => jump(id)}>{label}</button>
            ))}
          </nav>
        </div>
        <span className="text-lg font-semibold tabular">{soles(price)}</span>
        {discount ? <Badge className="bg-deal text-white rounded-full hidden sm:inline-flex">-{discount}%</Badge> : null}
        {url && (
          <Button asChild className="rounded-xl">
            <a href={url} target="_blank" rel="noreferrer">Comprar <ArrowSquareOut weight="duotone" /></a>
          </Button>
        )}
      </div>
    </div>
  )
}

/** Resumen bajo la foto: lo importante de un vistazo mientras se baja por la ficha. */
function Summary({ rows, lowest, current, level, checkedAt }: {
  rows: number; lowest: number | null; current: number | null; level: ProductDetail['price_level']; checkedAt: string | null
}) {
  const atLowest = lowest != null && current != null && current <= lowest
  const items: [typeof TrendDown, string, string, string?][] = [
    [Storefront, 'Tiendas comparadas', String(rows)],
    [TrendDown, 'Precio más bajo visto', soles(lowest), atLowest ? 'text-saving' : undefined],
    [level === 'alto' ? TrendUp : level === 'bajo' ? TrendDown : Equals, 'Nivel del precio',
      level === 'bajo' ? 'Más bajo de lo normal' : level === 'alto' ? 'Más alto de lo normal' : 'Habitual',
      level === 'bajo' ? 'text-saving' : level === 'alto' ? 'text-deal' : undefined],
  ]
  return (
    <div className="rounded-2xl border divide-y text-sm">
      {atLowest && (
        <div className="px-4 py-3 flex items-center gap-2 bg-lime/25 rounded-t-2xl font-medium">
          <span className="size-2 rounded-full bg-lime ring-2 ring-lime/40" /> Está en su precio más bajo
        </div>
      )}
      {items.map(([Icon, label, value, color]) => (
        <div key={label} className="px-4 py-3 flex items-center gap-3">
          <Icon size={18} weight="duotone" className="text-muted-foreground shrink-0" />
          <span className="text-muted-foreground flex-1">{label}</span>
          <b className={`font-semibold tabular ${color ?? ''}`}>{value}</b>
        </div>
      ))}
      {checkedAt && <p className="px-4 py-2.5 text-xs text-muted-foreground">Precios comparados {ago(checkedAt)}</p>}
    </div>
  )
}

function CompareStatus({ cmp, onRefresh }: { cmp?: Comparison; onRefresh: () => void }) {
  if (!cmp) return null
  if (cmp.status === 'running') {
    return <span className="text-xs text-muted-foreground flex items-center gap-1.5"><CircleNotch size={12} className="animate-spin" /> Comparando…</span>
  }
  return (
    <span className="text-xs text-muted-foreground flex items-center gap-1">
      {cmp.checked_at ? `Comparado ${ago(cmp.checked_at)}` : 'Aún no comparado'}
      <Button variant="ghost" size="sm" className="h-7 px-2" onClick={onRefresh}><ArrowsClockwise size={13} /> Actualizar</Button>
    </span>
  )
}

function AlertForm({ productId, bestPrice }: { productId: number; bestPrice: number | null }) {
  const [target, setTarget] = useState(bestPrice ? Math.floor(bestPrice * 0.9) : 0)
  const [contact, setContact] = useState('')
  const [status, setStatus] = useState<'idle' | 'ok' | 'error'>('idle')
  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await api.createAlert({ product_id: productId, target_price: target, channel: 'telegram', contact })
      setStatus('ok')
    } catch {
      setStatus('error')
    }
  }
  return (
    <form id="alerta" onSubmit={submit} className="scroll-mt-36 rounded-2xl border bg-muted/40 p-6 flex flex-col md:flex-row md:items-center gap-5">
      <div className="flex gap-3 items-start flex-1">
        <span className="grid size-11 place-items-center rounded-xl bg-background border shrink-0"><BellRinging size={22} weight="duotone" className="text-saving" /></span>
        <div>
          <h2 className="font-semibold">¿Muy caro? Te avisamos cuando baje</h2>
          <p className="text-sm text-muted-foreground">Recibe un mensaje en Telegram cuando llegue al precio que quieres.</p>
          {status === 'ok' && <p className="text-saving flex items-center gap-1.5 text-sm mt-2"><CheckCircle weight="duotone" /> Listo, te avisaremos cuando baje.</p>}
          {status === 'error' && <p className="text-deal text-sm mt-2">No se pudo crear la alerta.</p>}
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <div className="relative w-32">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">S/</span>
          <Input type="number" min={1} value={target} className="pl-8 bg-background" aria-label="Precio objetivo"
            onChange={(e) => setTarget(Number(e.target.value))} />
        </div>
        <Input className="w-44 bg-background" value={contact} placeholder="@usuario de Telegram" aria-label="Usuario de Telegram"
          onChange={(e) => setContact(e.target.value)} />
        <Button disabled={!contact || !target}>Alertarme</Button>
      </div>
    </form>
  )
}
