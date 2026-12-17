// Cliente de la API del comparador (FastAPI en :8010, vía proxy de Vite).

export type Store = { slug: string; name: string; host: string; card_name: string | null }
export type Category = { slug: string; name: string; family: string }

export type ProductCard = {
  id: number
  title: string
  brand: string
  image_url: string
  category_slug: string | null
  best_price: number | null
  best_store_slug: string | null
  best_discount_pct: number | null
  change_pct: number | null
  offers_count: number
  best_url: string
  best_card_price: number | null
  best_card_name: string | null
}

export type Offer = {
  store_slug: string
  title: string
  url: string
  price: number | null
  list_price: number | null
  card_price: number | null
  card_name: string | null
  in_stock: boolean
  discount_pct: number | null
  list_seen?: boolean | null
  list_reason?: 'tiendas' | 'historial' | null
  max_seen?: number | null
}

export type HistoryPoint = { day: string; best_price: number | null; best_card_price: number | null }

export type ProductDetail = ProductCard & {
  offers: Offer[]
  history: HistoryPoint[]
  price_level: 'bajo' | 'habitual' | 'alto' | null
  verdict: { kind: 'comprar' | 'esperar' | 'normal' | 'pocos_datos'; title: string; text: string } | null
}

export type Match = Offer & { score: number; checked_at: string; product_id: number }
export type Comparison = {
  status: 'idle' | 'running' | 'done' | 'error'
  query: string | null
  checked_at: string | null
  report: { store: string; found: boolean; error: string }[]
  matches: Match[]
}

export type StoreReport = { store: string; products: number; error: string }
export type Facets = {
  stores: Record<string, number>
  brands: { name: string; count: number }[]
  categories: Record<string, number>
  price_min: number | null
  price_max: number | null
}
export type ProductList = {
  items: ProductCard[]; total: number; page: number; size: number
  stores: StoreReport[] | null; facets: Facets | null
  /** 'tiendas': respuesta directa de las tiendas (base caída o sin precios al día). Sin ficha ni historial; ids negativos. */
  source?: 'tiendas'
}

export type Filters = {
  q: string
  stores: string[]
  brands: string[]
  categories: string[]
  sort: string
  top: boolean
  bajaron: boolean
  discount: boolean
  card: boolean
  multi: boolean
  errores: boolean
  ids: string[]
  min_price: number | null
  max_price: number | null
  page: number
}

export const EMPTY_FILTERS: Filters = {
  q: '', stores: [], brands: [], categories: [], sort: 'relevancia', top: false, bajaron: false,
  discount: false, card: false, multi: false, errores: false, ids: [], min_price: null, max_price: null, page: 1,
}

/** Lo contrario de filtersFromParams: solo lo que difiere de EMPTY_FILTERS, para guardar los filtros en la ruta. */
export function filtersToParams(f: Filters): Record<string, string> {
  const out: Record<string, string> = {}
  for (const [k, v] of Object.entries(f)) {
    const def = (EMPTY_FILTERS as unknown as Record<string, unknown>)[k]
    if (Array.isArray(v)) { if (v.length) out[k] = v.join(',') }
    else if (v === true) out[k] = '1'
    else if (v !== false && v !== null && v !== '' && v !== def) out[k] = String(v)
  }
  return out
}

/** Filtros desde la ruta (#/buscar?q=iphone&top=1&min_price=30). Las secciones de la portada usan lo mismo,
 *  así «Ver todo» abre exactamente la lista que muestra la sección. */
export function filtersFromParams(params: URLSearchParams): Filters {
  const list = (k: string) => (params.get(k) ? params.get(k)!.split(',') : [])
  const flag = (k: string) => params.get(k) === '1' || params.get(k) === 'true'
  const num = (k: string) => (params.get(k) && !isNaN(Number(params.get(k))) ? Number(params.get(k)) : null)
  return {
    ...EMPTY_FILTERS, q: params.get('q') ?? '', sort: params.get('sort') ?? 'relevancia',
    stores: list('stores'), categories: list('categories'), brands: list('brands'),
    top: flag('top'), bajaron: flag('bajaron'), multi: flag('multi'), errores: flag('errores'),
    discount: flag('discount'), card: flag('card'), min_price: num('min_price'), max_price: num('max_price'),
    page: Math.max(1, num('page') ?? 1),
  }
}

// En local, /api va al backend por el proxy de Vite. Publicada (compras-peru.pages.dev),
// VITE_API_URL apunta a la API en Render.
export const API_BASE = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') ?? ''

// Pedidos en curso: el cargador (components/Loader) se muestra mientras haya alguno.
let pending = 0
const listeners = new Set<(n: number) => void>()
export const onPending = (fn: (n: number) => void) => { listeners.add(fn); return () => { listeners.delete(fn) } }
const setPending = (d: number) => { pending += d; listeners.forEach((fn) => fn(pending)) }

// track=false: pedidos de fondo que no deben tapar la página (p. ej. comparar en otras tiendas).
async function get<T>(path: string, track = true): Promise<T> {
  if (track) setPending(1)
  try {
    const r = await fetch(API_BASE + path)
    if (!r.ok) throw new Error(`${r.status} ${path}`)
    return await r.json()
  } finally {
    if (track) setPending(-1)
  }
}

export type MissedReason = 'ya_avisada' | 'super' | 'precio_bajo' | 'descartada' | 'sin_revisar'
export type MissedOffer = {
  id: number; product_id: number; title: string; url: string; image_url: string; store_slug: string; store_name: string
  price: number; list_price: number; pct: number; reason: MissedReason; notified_price: number | null
}
export type MissedPage = { items: MissedOffer[]; counts: Partial<Record<MissedReason, number>>; total: number; page: number; size: number }

export const api = {
  missed: (reason: MissedReason | null, page: number) =>
    get<MissedPage>(`/api/no-enviadas?${new URLSearchParams({ ...(reason ? { motivo: reason } : {}), page: String(page), size: '24' })}`),
  products(f: Filters) {
    const qs = new URLSearchParams()
    Object.entries(f).forEach(([k, v]) => {
      if (Array.isArray(v)) { if (v.length) qs.set(k, v.join(',')) }
      else if (v !== null && v !== '' && v !== false) qs.set(k, String(v))
    })
    return get<ProductList>(`/api/products?${qs}`)
  },
  product: (id: number) => get<ProductDetail>(`/api/products/${id}`),
  compare: (id: number, refresh = false) => get<Comparison>(`/api/products/${id}/compare${refresh ? '?refresh=true' : ''}`, false),
  stores: () => get<Store[]>('/api/stores'),
  categories: () => get<Category[]>('/api/categories'),
  async createAlert(body: { product_id: number; target_price: number; channel: string; contact: string }) {
    const r = await fetch(API_BASE + '/api/alerts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    if (!r.ok) throw new Error(await r.text())
    return r.json()
  },
}

export const soles = (v: number | null | undefined) =>
  v == null ? '—' : `S/ ${v.toLocaleString('es-PE', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`

// Las fotos se piden directo a la tienda (más rápido, sin decirle de qué página vienen).
// Si alguna tienda la bloquea (p. ej. Ripley), se pide por la API como respaldo.
// En Falabella se pide una versión de 400 px para que pese menos.
const small = (url: string) => url.replace(/\/width=\d+,height=\d+,quality=\d+/, '/width=400,height=400,quality=70')
export const img = (url: string) => url ? `${API_BASE}/api/img?u=${encodeURIComponent(small(url))}` : ''
export const imgProps = (url: string) => ({
  src: url ? small(url) : '',
  referrerPolicy: 'no-referrer' as const,
  onError: (e: { currentTarget: HTMLImageElement }) => {
    const el = e.currentTarget, proxy = img(url)
    if (proxy && el.src !== proxy) el.src = proxy
  },
})
