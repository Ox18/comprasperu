import { useMemo, useState } from 'react'
import { HistoryPoint, soles } from '@/api'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

type Day = { day: string; price: number | null; card: number | null }

/** Un valor por día del rango: el precio de ese día o, si no se leyó, el último conocido. */
function fill(points: HistoryPoint[], days: number): Day[] {
  const byDay = new Map(points.map((p) => [p.day, p]))
  const start = new Date(); start.setHours(12, 0, 0, 0); start.setDate(start.getDate() - (days - 1))
  const startKey = start.toISOString().slice(0, 10)
  let price: number | null = null, card: number | null = null
  for (const p of points) if (p.day < startKey) { price = p.best_price; card = p.best_card_price }
  return Array.from({ length: days }, (_, i) => {
    const d = new Date(start); d.setDate(start.getDate() + i)
    const key = d.toISOString().slice(0, 10)
    const p = byDay.get(key)
    if (p) { price = p.best_price ?? price; card = p.best_card_price }
    return { day: key, price, card }
  })
}

const short = (day: string) => `${Number(day.slice(8, 10))}/${day.slice(5, 7)}`
const money = (v: number) => v.toLocaleString('en-US', { maximumFractionDigits: 0 })

/** Escala «bonita» del eje: 5 a 8 marcas en pasos de 1, 2 o 5 × 10ⁿ. */
function niceTicks(lo: number, hi: number) {
  const span = hi - lo || hi * 0.2 || 10
  const raw = span / 6
  const mag = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 5, 10].map((m) => m * mag).find((s) => s >= raw)!
  const min = Math.floor((lo - span * 0.05) / step) * step
  const max = Math.ceil((hi + span * 0.05) / step) * step
  return { min: Math.max(0, min), max, ticks: Array.from({ length: Math.round((max - Math.max(0, min)) / step) + 1 }, (_, i) => Math.max(0, min) + i * step) }
}

/** Línea suave entre puntos (curva en S en cada cambio de precio, como en Compy). */
function smooth(pts: [number, number][]) {
  return pts.reduce((d, [x, y], i) => {
    if (i === 0) return `M${x},${y}`
    const [px, py] = pts[i - 1]
    const mx = (px + x) / 2
    return `${d} C${mx},${py} ${mx},${y} ${x},${y}`
  }, '')
}

/** Historial de precios estilo Compy: compacto, un punto por día, fechas inclinadas y «Mostrar en: N días». */
export function PriceChart({ points }: { points: HistoryPoint[] }) {
  const [days, setDays] = useState(30)
  const [hover, setHover] = useState<number | null>(null)
  const data = useMemo(() => fill(points, days), [points, days])
  const known = data.map((d, i) => [i, d] as const).filter(([, d]) => d.price != null)

  const W = 600, H = 360, L = 70, R = 14, T = 12, B = 78
  const values = known.map(([, d]) => d.price!)
  const { min, max, ticks } = niceTicks(values.length ? Math.min(...values) : 0, values.length ? Math.max(...values) : 100)
  const x = (i: number) => L + (i * (W - L - R)) / Math.max(1, data.length - 1)
  const y = (v: number) => T + ((max - v) * (H - T - B)) / (max - min || 1)
  const line = known.map(([i, d]) => [x(i), y(d.price!)] as [number, number])
  const path = smooth(line)
  const area = line.length ? `${path} V${H - B} H${line[0][0]} Z` : ''
  const every = days <= 7 ? 1 : days <= 30 ? 2 : 7
  const h = hover != null ? data[hover] : null

  return (
    <div className="max-w-2xl space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xl font-semibold tracking-tight">Historial de precios</h2>
        <Select value={String(days)} onValueChange={(v) => setDays(Number(v))}>
          <SelectTrigger className="bg-foreground text-background border-0 rounded-xl h-10 px-4 font-medium [&_svg]:!text-background [&_svg]:opacity-100" aria-label="Rango del historial">
            <span>Mostrar en:</span> <SelectValue />
          </SelectTrigger>
          <SelectContent align="end">
            {[7, 30, 90].map((r) => <SelectItem key={r} value={String(r)}>{r} días</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      <div className="relative">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto select-none" role="img" aria-label={`Historial de ${days} días`}
          onMouseLeave={() => setHover(null)}
          onMouseMove={(e) => {
            const box = e.currentTarget.getBoundingClientRect()
            const i = Math.round(((((e.clientX - box.left) / box.width) * W - L) / (W - L - R)) * (data.length - 1))
            setHover(i >= 0 && i < data.length && data[i].price != null ? i : null)
          }}>
          <defs>
            <linearGradient id="hist" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor="var(--color-saving)" stopOpacity=".22" />
              <stop offset="1" stopColor="var(--color-saving)" stopOpacity=".06" />
            </linearGradient>
          </defs>
          {/* rejilla */}
          {ticks.map((t) => <line key={t} x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke="var(--color-border)" />)}
          {data.map((d, i) => i % every === 0 && <line key={d.day} x1={x(i)} x2={x(i)} y1={T} y2={H - B} stroke="var(--color-border)" />)}
          {/* ejes */}
          <line x1={L} x2={L} y1={T} y2={H - B} stroke="var(--color-muted-foreground)" strokeOpacity=".5" />
          <line x1={L} x2={W - R} y1={H - B} y2={H - B} stroke="var(--color-muted-foreground)" strokeOpacity=".5" />
          {ticks.map((t) => (
            <text key={t} x={L - 8} y={y(t) + 4} textAnchor="end" fontSize="12" fill="var(--color-muted-foreground)" className="tabular">{money(t)}</text>
          ))}
          {data.map((d, i) => i % every === 0 && (
            <text key={d.day} x={x(i)} y={H - B + 14} fontSize="12" fill="var(--color-muted-foreground)" textAnchor="end"
              transform={`rotate(-45 ${x(i)} ${H - B + 14})`}>{short(d.day)}</text>
          ))}
          <text x={14} y={(T + H - B) / 2} fontSize="12" fontWeight="600" fill="var(--color-muted-foreground)" textAnchor="middle"
            transform={`rotate(-90 14 ${(T + H - B) / 2})`}>Precio</text>
          <text x={(L + W - R) / 2} y={H - 6} fontSize="12" fontWeight="600" fill="var(--color-muted-foreground)" textAnchor="middle">Fecha</text>
          {/* datos */}
          {area && <path d={area} fill="url(#hist)" />}
          <path d={path} fill="none" stroke="var(--color-saving)" strokeWidth="2.5" />
          {line.map(([cx, cy], k) => <circle key={k} cx={cx} cy={cy} r={hover === known[k][0] ? 5 : 2.6} fill="var(--color-saving)" stroke="white" strokeWidth={hover === known[k][0] ? 2 : 0} />)}
          {h?.price != null && hover != null && <line x1={x(hover)} x2={x(hover)} y1={T} y2={H - B} stroke="var(--color-foreground)" strokeOpacity=".25" strokeDasharray="3 3" />}
        </svg>
        {h?.price != null && hover != null && (
          <div className="absolute pointer-events-none rounded-lg border bg-popover px-3 py-2 text-xs shadow-md"
            style={{ left: `${(x(hover) / W) * 100}%`, top: `${(y(h.price) / H) * 100}%`, transform: `translate(${hover > data.length / 2 ? '-112%' : '12%'}, -50%)` }}>
            <div className="text-muted-foreground">{short(h.day)}</div>
            <div className="font-semibold text-sm tabular">{soles(h.price)}</div>
            {h.card != null && <div className="text-saving tabular">Con tarjeta {soles(h.card)}</div>}
          </div>
        )}
        {!known.length && <p className="absolute inset-0 grid place-items-center text-sm text-muted-foreground">Todavía no hay precios en este rango.</p>}
      </div>
      {known.length > 0 && known[0][0] > 0 && (
        <p className="text-xs text-muted-foreground">Seguimos este producto desde el {short(known[0][1].day)}; el historial crece con cada lectura diaria.</p>
      )}
    </div>
  )
}
