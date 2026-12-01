import { useEffect, useState } from 'react'
import { ImageBroken, TelegramLogo } from '@phosphor-icons/react'
import { api, imgProps, MissedPage, MissedReason, soles, Store } from '@/api'
import { StoreLogo } from '@/components/StoreLogo'
import { TileSkeleton } from '@/components/ProductTile'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'

/** Por qué no llegó al grupo (mismas reglas que el bot de Telegram). */
const REASONS: [MissedReason, string, string][] = [
  ['ya_avisada', 'Ya avisadas antes', 'Ya se mandó a este precio o casi; vuelve a salir si baja 5 % más.'],
  ['precio_bajo', 'Precio normal bajo', 'Su precio «antes» es menor a S/ 30.'],
  ['super', 'Súper y comida', 'Comida y productos de supermercado no se mandan al grupo.'],
  ['descartada', 'Descartadas al revisar', 'Su historial dice que no es una baja real, o es accesorio o reacondicionado.'],
  ['sin_revisar', 'Por revisar', 'El bot aún no llega a revisarla.'],
]
/** Etiqueta de cada tarjeta (en singular). */
const LABEL: Record<MissedReason, string> = {
  ya_avisada: 'Ya avisada', precio_bajo: 'Precio normal menor a S/ 30', super: 'Súper o comida',
  descartada: 'Descartada al revisar', sin_revisar: 'Por revisar',
}

/** #/no-llegaron: ofertas de 70 % o más de las últimas 24 h que no se mandaron a Telegram, con el motivo. */
export function NotSent() {
  const [reason, setReason] = useState<MissedReason | null>(null)
  const [page, setPage] = useState(1)
  const [data, setData] = useState<MissedPage | null>(null)
  const [error, setError] = useState('')
  const [stores, setStores] = useState<Store[]>([])
  useEffect(() => { api.stores().then(setStores).catch(() => {}) }, [])
  useEffect(() => {
    let off = false
    setError('')
    api.missed(reason, page).then((d) => { if (!off) setData(d) }).catch((e) => { if (!off) setError(String(e)) })
    return () => { off = true }
  }, [reason, page])
  const storeBy = Object.fromEntries(stores.map((s) => [s.slug, s]))
  const counts = data?.counts ?? {}
  const all = Object.values(counts).reduce((a, b) => a + (b ?? 0), 0)
  const pages = data ? Math.ceil(data.total / data.size) : 0
  const pick = (r: MissedReason | null) => { setReason(r); setPage(1); setData(null) }
  const help = REASONS.find(([k]) => k === reason)?.[2]

  return (
    <div className="max-w-6xl mx-auto px-4 py-10 space-y-6">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">No llegaron al grupo</h1>
        <p className="text-muted-foreground">
          <TelegramLogo size={18} weight="duotone" className="inline -mt-0.5 mr-1.5" />Ofertas de 70 % o más vistas en las últimas 24 horas que no se mandaron a Telegram, y por qué.
        </p>
      </div>

      <div className="flex gap-2 overflow-x-auto scroll-row">
        {([[null, 'Todas', all] as const, ...REASONS.map(([k, l]) => [k, l, counts[k] ?? 0] as const)])
          .filter(([k, , n]) => k === null || n > 0 || k === reason)
          .map(([k, label, n]) => (
            <Button key={label} size="sm" variant={reason === k ? 'default' : 'secondary'} className="rounded-full shrink-0" onClick={() => pick(k)}>
              {label} <span className="tabular opacity-70">{data ? n.toLocaleString('es-PE') : '…'}</span>
            </Button>
          ))}
      </div>
      {help && <p className="rounded-xl border bg-lime/15 px-4 py-3 text-sm">{help}</p>}
      {error && <p className="text-deal">No se pudo cargar: {error}</p>}

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
        {data ? data.items.map((o) => (
          <Card key={o.id} className="group relative gap-0 p-0 overflow-hidden transition hover:shadow-lg hover:-translate-y-0.5">
            <a href={`#/producto/${o.product_id}`} className="absolute inset-0 z-0" aria-label={o.title} />
            <div className="relative h-32 sm:h-40 bg-white px-6 pt-9 pb-1 grid place-items-center">
              {o.image_url
                ? <img {...imgProps(o.image_url)} alt="" loading="lazy" decoding="async" className="max-h-20 sm:max-h-28 max-w-[75%] object-contain" />
                : <ImageBroken size={32} weight="duotone" className="opacity-30" />}
              <span className="absolute top-2.5 left-2.5 rounded-full bg-deal px-2 py-0.5 text-xs font-semibold text-white tabular">-{o.pct}%</span>
              <span className="absolute top-2.5 right-2.5"><StoreLogo store={storeBy[o.store_slug]} size={24} /></span>
            </div>
            <div className="flex flex-col gap-1 px-3 sm:px-4 pb-4 pt-2">
              <h3 className="text-sm font-semibold leading-snug line-clamp-2 min-h-[2.5rem]">{o.title}</h3>
              <div className="flex items-baseline gap-2 flex-wrap">
                <strong className="text-lg font-semibold tabular">{soles(o.price)}</strong>
                <s className="text-sm text-muted-foreground tabular">{soles(o.list_price)}</s>
              </div>
              <span className="text-xs text-muted-foreground">{o.store_name}</span>
              <span className="mt-1 self-start rounded-full bg-muted px-2 py-0.5 text-xs font-medium">
                {LABEL[o.reason]}{o.reason === 'ya_avisada' && o.notified_price ? ` a ${soles(o.notified_price)}` : ''}
              </span>
              <a href={o.url} target="_blank" rel="noreferrer"
                className="relative z-10 mt-2 text-xs sm:text-sm font-medium underline underline-offset-4 hover:text-saving">Ver en la tienda</a>
            </div>
          </Card>
        )) : Array.from({ length: 8 }, (_, i) => <TileSkeleton key={i} />)}
      </div>
      {data && !data.items.length && <p className="text-center text-muted-foreground py-10">Nada por aquí en las últimas 24 horas.</p>}

      {pages > 1 && (
        <div className="flex items-center justify-center gap-3">
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => { setPage(page - 1); scrollTo(0, 0) }}>Anterior</Button>
          <span className="text-sm text-muted-foreground tabular">{page} de {pages}</span>
          <Button variant="outline" size="sm" disabled={page >= pages} onClick={() => { setPage(page + 1); scrollTo(0, 0) }}>Siguiente</Button>
        </div>
      )}
    </div>
  )
}
