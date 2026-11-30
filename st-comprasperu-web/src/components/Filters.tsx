import { useEffect, useState, type ReactNode } from 'react'
import { ArrowCounterClockwise } from '@phosphor-icons/react'
import { Category, EMPTY_FILTERS, Facets, Filters, Store } from '@/api'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Separator } from '@/components/ui/separator'
import { Switch } from '@/components/ui/switch'

type Props = {
  filters: Filters
  facets: Facets | null
  stores: Store[]
  categories: Category[]
  onChange: (patch: Partial<Filters>) => void
}

const toggle = (list: string[], value: string) =>
  list.includes(value) ? list.filter((v) => v !== value) : [...list, value]

export const activeFilters = (f: Filters) =>
  f.stores.length + f.brands.length + f.categories.length
  + Number(f.discount) + Number(f.card) + Number(f.multi)
  + Number(f.min_price !== null) + Number(f.max_price !== null)

/** Espera a que se deje de escribir antes de filtrar por precio. */
function useDebounced(value: number | null, commit: (v: number | null) => void): [string, (v: string) => void] {
  const [draft, setDraft] = useState(value === null ? '' : String(value))
  useEffect(() => setDraft(value === null ? '' : String(value)), [value])
  useEffect(() => {
    const next = draft === '' ? null : Number(draft)
    if (next === value) return
    const t = setTimeout(() => commit(next), 450)
    return () => clearTimeout(t)
  }, [draft])
  return [draft, setDraft]
}

/** Panel de filtros (columna en escritorio; dentro de un Sheet en celular). */
export function FiltersPanel({ filters, facets, stores, categories, onChange }: Props) {
  const [min, setMin] = useDebounced(filters.min_price, (v) => onChange({ min_price: v }))
  const [max, setMax] = useDebounced(filters.max_price, (v) => onChange({ max_price: v }))
  const count = activeFilters(filters)
  const storeRows = stores.filter((s) => (facets?.stores[s.slug] ?? 0) > 0 || filters.stores.includes(s.slug))
    .sort((a, b) => (facets?.stores[b.slug] ?? 0) - (facets?.stores[a.slug] ?? 0) || a.name.localeCompare(b.name))
  const categoryRows = categories.filter((c) => (facets?.categories[c.slug] ?? 0) > 0)

  return (
    <div className="space-y-5 text-sm">
      <div className="flex items-center justify-between h-8">
        <h2 className="font-semibold">Filtros {count > 0 && <span className="text-muted-foreground font-normal">({count})</span>}</h2>
        {count > 0 && (
          <Button variant="ghost" size="sm" onClick={() => onChange({ ...EMPTY_FILTERS, q: filters.q, sort: filters.sort })}>
            <ArrowCounterClockwise /> Limpiar
          </Button>
        )}
      </div>

      <Group title="Mostrar">
        <Toggle label="Solo con descuento" checked={filters.discount} onChange={(v) => onChange({ discount: v })} />
        <Toggle label="Con precio de tarjeta" checked={filters.card} onChange={(v) => onChange({ card: v })} />
        <Toggle label="En 2 tiendas o más" checked={filters.multi} onChange={(v) => onChange({ multi: v })} />
      </Group>

      <Group title="Precio (S/)">
        <div className="flex items-center gap-2">
          <Input type="number" min={0} inputMode="numeric" placeholder="Desde" value={min} onChange={(e) => setMin(e.target.value)} aria-label="Precio desde" />
          <span className="text-muted-foreground">–</span>
          <Input type="number" min={0} inputMode="numeric" placeholder="Hasta" value={max} onChange={(e) => setMax(e.target.value)} aria-label="Precio hasta" />
        </div>
      </Group>

      <Group title="Tiendas">
        {storeRows.map((s) => (
          <Check key={s.slug} label={s.name} count={facets?.stores[s.slug] ?? 0} checked={filters.stores.includes(s.slug)}
            onChange={() => onChange({ stores: toggle(filters.stores, s.slug) })} />
        ))}
      </Group>

      {categoryRows.length > 1 && (
        <Group title="Categoría">
          {categoryRows.map((c) => (
            <Check key={c.slug} label={c.name} count={facets?.categories[c.slug] ?? 0} checked={filters.categories.includes(c.slug)}
              onChange={() => onChange({ categories: toggle(filters.categories, c.slug) })} />
          ))}
        </Group>
      )}

      {!!facets?.brands.length && (
        <Group title="Marca">
          {facets.brands.map((b) => (
            <Check key={b.name} label={b.name.toLowerCase()} count={b.count} checked={filters.brands.includes(b.name)}
              onChange={() => onChange({ brands: toggle(filters.brands, b.name) })} capitalize />
          ))}
        </Group>
      )}
    </div>
  )
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2.5">
      <Separator />
      <h3 className="text-xs font-medium uppercase tracking-wide text-muted-foreground pt-2">{title}</h3>
      {children}
    </section>
  )
}

function Check({ label, count, checked, onChange, capitalize = false }: {
  label: string; count: number; checked: boolean; onChange: () => void; capitalize?: boolean
}) {
  return (
    <label className={`flex items-center gap-2.5 cursor-pointer ${count || checked ? '' : 'opacity-40'}`}>
      <Checkbox checked={checked} onCheckedChange={onChange} />
      <span className={`flex-1 truncate ${capitalize ? 'capitalize' : ''}`}>{label}</span>
      <span className="text-xs text-muted-foreground tabular">{count || ''}</span>
    </label>
  )
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-center justify-between gap-2 cursor-pointer">
      <span>{label}</span>
      <Switch checked={checked} onCheckedChange={onChange} />
    </label>
  )
}
