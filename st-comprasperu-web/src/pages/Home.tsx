import { useEffect, useRef, useState } from 'react'
import { ArrowDown, CaretLeft, CaretRight, CircleNotch, Fire, FunnelSimple, Stack, X } from '@phosphor-icons/react'
import { searchLink } from '@/nav'
import { api, Category, EMPTY_FILTERS, Filters, filtersFromParams as fromParams, filtersToParams, ProductList, Store } from '@/api'
import { activeFilters, FiltersPanel } from '@/components/Filters'
import { ProductTile, TileSkeleton } from '@/components/ProductTile'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet'

const SORTS: [string, string][] = [
  ['relevancia', 'En más tiendas'],
  ['oferta', 'Mayor descuento'],
  ['precio_asc', 'Menor precio'],
  ['precio_desc', 'Mayor precio'],
  ['nuevos', 'Recién agregados'],
]

export function Home({ params }: { params: URLSearchParams }) {
  const [filters, setFilters] = useState<Filters>(() => fromParams(params))
  const [data, setData] = useState<ProductList>()
  const [stores, setStores] = useState<Store[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.stores().then(setStores).catch(() => {})
    api.categories().then(setCategories).catch(() => {})
  }, [])

  useEffect(() => {
    let cancelled = false
    setError('')
    setLoading(true)
    api.products(filters)
      .then((d) => { if (!cancelled) setData(d) })
      .catch((e) => { if (!cancelled) setError(String(e)) })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [filters])

  // Los filtros viven en la ruta: al ir al detalle y volver, la lista queda igual (filtros, orden y página).
  useEffect(() => {
    const link = searchLink(filtersToParams(filters))
    if (location.hash !== link) history.replaceState(null, '', link)
    try { sessionStorage.setItem('lastSearch', link) } catch { /* sin almacenamiento */ }
  }, [filters])

  // Recordar hasta dónde bajó en esta lista y volver ahí al regresar.
  useEffect(() => {
    let raf = 0
    const save = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => {
      try { sessionStorage.setItem('scroll:' + location.hash, String(scrollY)) } catch { /* sin almacenamiento */ }
    }) }
    addEventListener('scroll', save, { passive: true })
    return () => { removeEventListener('scroll', save); cancelAnimationFrame(raf) }
  }, [])
  // Se lee al montar, antes de que el «subir al inicio» del cambio de ruta guarde un 0 encima.
  const savedY = useRef<number | null>(null)
  if (savedY.current === null) {
    try { savedY.current = Number(sessionStorage.getItem('scroll:' + location.hash) ?? 0) } catch { savedY.current = 0 }
  }
  useEffect(() => {
    if (!data || !savedY.current) return
    const y = savedY.current
    savedY.current = 0
    requestAnimationFrame(() => scrollTo(0, y))
  }, [data])

  const change = (patch: Partial<Filters>) => setFilters((f) => ({ ...f, page: 1, ...patch }))
  const storeBy = Object.fromEntries(stores.map((s) => [s.slug, s]))
  const pages = data ? Math.ceil(data.total / data.size) : 0
  // Ninguna tienda respondió: no es que no exista el producto.
  const noAnswer = !!data?.stores?.length && data.stores.every((s) => s.error)
  const nActive = activeFilters(filters)
  const title = filters.q ? `«${filters.q}»` : filters.errores ? 'Posibles errores de precio' : filters.top ? 'Top ofertas' : filters.bajaron ? 'Bajaron hoy'
    : filters.multi ? 'En varias tiendas' : 'Todos los productos'
  const panel = <FiltersPanel filters={filters} facets={data?.facets ?? null} stores={stores} categories={categories} onChange={change} />

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 grid lg:grid-cols-[240px_1fr] gap-10">
      <aside className="hidden lg:block">{panel}</aside>

      <section className="min-w-0 space-y-5">
        {loading && filters.q && (
          <div className="rounded-xl border bg-muted/40 px-4 py-3 text-sm flex items-center gap-2" role="status">
            <CircleNotch size={16} className="animate-spin" /> Buscando «{filters.q}» en las tiendas…
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3 justify-between">
          <h1 className="text-2xl font-semibold tracking-tight">
            {title} <span className="text-base font-normal text-muted-foreground">· {data ? data.total.toLocaleString('es-PE') : '—'} productos</span>
          </h1>
          <div className="flex gap-2">
            <Sheet>
              <SheetTrigger asChild>
                <Button variant="outline" size="sm" className="lg:hidden"><FunnelSimple weight="duotone" /> Filtros {nActive > 0 && `(${nActive})`}</Button>
              </SheetTrigger>
              <SheetContent side="left" className="overflow-y-auto p-5">
                <SheetHeader className="p-0"><SheetTitle className="sr-only">Filtros</SheetTitle></SheetHeader>
                {panel}
              </SheetContent>
            </Sheet>
            <Select value={filters.sort} onValueChange={(v) => change({ sort: v })}>
              <SelectTrigger size="sm" className="w-44" aria-label="Ordenar"><SelectValue /></SelectTrigger>
              <SelectContent>{SORTS.map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}</SelectContent>
            </Select>
          </div>
        </div>

        <div className="flex gap-2 overflow-x-auto scroll-row">
          {([
            ['Todo', !filters.top && !filters.bajaron, () => change({ top: false, bajaron: false }), null],
            ['Top ofertas', filters.top, () => change({ top: !filters.top, bajaron: false }), Fire],
            ['Bajaron hoy', filters.bajaron, () => change({ bajaron: !filters.bajaron, top: false }), ArrowDown],
            ['En varias tiendas', filters.multi, () => change({ multi: !filters.multi }), Stack],
          ] as const).map(([label, on, click, Icon]) => (
            <Button key={label} size="sm" variant={on ? 'default' : 'secondary'} className="rounded-full" onClick={click}>
              {Icon && <Icon weight="duotone" />} {label}
            </Button>
          ))}
        </div>

        {filters.errores && (
          <p className="rounded-xl border bg-lime/15 px-4 py-3 text-sm">
            <b>Cómo los elegimos:</b> el mismo producto cuesta al menos <b>50 % más en otra tienda</b>, o tiene un descuento
            grande pero creíble (70 % a 95 %) sobre un «antes» de S/ 10 o más, y que no haya estado más barato en los últimos 60 días. Descartamos los «-100 %» y similares, que suelen ser datos mal cargados.
            Revisa en la tienda antes de comprar: pueden corregirlo en cualquier momento.
          </p>
        )}

        <ActiveChips filters={filters} storeBy={storeBy} categories={categories} onChange={change} />

        {data?.source === 'tiendas' && data.total > 0 && (
          <p className="rounded-xl border bg-lime/15 px-4 py-3 text-sm" role="status">
            <b>Precios directo de las tiendas.</b> El historial y la comparación no están disponibles por ahora.
          </p>
        )}

        {error && (
          <div className="text-center py-16 space-y-3">
            <p className="text-muted-foreground">No pudimos cargar los productos en este momento.</p>
            <Button variant="outline" onClick={() => change({})}>Reintentar</Button>
          </div>
        )}

        <div className="grid grid-cols-2 md:grid-cols-3 gap-5">
          {loading && !data
            ? Array.from({ length: 6 }, (_, i) => <TileSkeleton key={i} />)
            : data?.items.map((p) => <ProductTile key={p.id} product={p} stores={storeBy} />)}
        </div>

        {data && !loading && !error && data.total === 0 && (noAnswer ? (
          <div className="text-center py-16 space-y-3">
            <p className="text-muted-foreground">Las tiendas no respondieron a tiempo.</p>
            <Button variant="outline" onClick={() => change({})}>Reintentar</Button>
          </div>
        ) : (
          <div className="text-center py-16 space-y-3">
            <p className="text-muted-foreground">No encontramos productos con esos filtros.</p>
            <Button variant="outline" onClick={() => change({ ...EMPTY_FILTERS, q: filters.q })}>Quitar filtros</Button>
          </div>
        ))}

        {pages > 1 && (
          <nav className="flex items-center justify-center gap-3 pt-4" aria-label="Páginas">
            <Button variant="outline" size="sm" disabled={filters.page === 1}
              onClick={() => { setFilters((f) => ({ ...f, page: f.page - 1 })); scrollTo(0, 0) }}><CaretLeft /> Anterior</Button>
            <span className="text-sm tabular text-muted-foreground">Página {filters.page} de {pages}</span>
            <Button variant="outline" size="sm" disabled={filters.page === pages}
              onClick={() => { setFilters((f) => ({ ...f, page: f.page + 1 })); scrollTo(0, 0) }}>Siguiente <CaretRight /></Button>
          </nav>
        )}
      </section>
    </div>
  )
}

function ActiveChips({ filters, storeBy, categories, onChange }: {
  filters: Filters; storeBy: Record<string, Store>; categories: Category[]; onChange: (p: Partial<Filters>) => void
}) {
  const catName = Object.fromEntries(categories.map((c) => [c.slug, c.name]))
  const chips: [string, () => void][] = [
    ...filters.stores.map((s): [string, () => void] => [storeBy[s]?.name ?? s, () => onChange({ stores: filters.stores.filter((x) => x !== s) })]),
    ...filters.brands.map((b): [string, () => void] => [b.charAt(0) + b.slice(1).toLowerCase(), () => onChange({ brands: filters.brands.filter((x) => x !== b) })]),
    ...filters.categories.map((c): [string, () => void] => [catName[c] ?? c, () => onChange({ categories: filters.categories.filter((x) => x !== c) })]),
  ]
  if (filters.discount) chips.push(['Con descuento', () => onChange({ discount: false })])
  if (filters.card) chips.push(['Precio con tarjeta', () => onChange({ card: false })])
  if (filters.min_price !== null) chips.push([`Desde S/ ${filters.min_price}`, () => onChange({ min_price: null })])
  if (filters.max_price !== null) chips.push([`Hasta S/ ${filters.max_price}`, () => onChange({ max_price: null })])
  if (!chips.length) return null
  return (
    <div className="flex flex-wrap gap-2">
      {chips.map(([label, remove]) => (
        <Badge key={label} variant="secondary" asChild className="rounded-full px-3 py-1 cursor-pointer">
          <button onClick={remove} aria-label={`Quitar filtro ${label}`}>{label} <X size={12} /></button>
        </Badge>
      ))}
    </div>
  )
}
