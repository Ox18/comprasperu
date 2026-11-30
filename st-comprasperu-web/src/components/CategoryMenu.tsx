import { useEffect, useState } from 'react'
import { Baby, CaretDown, Desktop, Dress, House, Package, ShoppingCart, SquaresFour } from '@phosphor-icons/react'
import { api, Category, EMPTY_FILTERS } from '@/api'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { searchLink } from '@/nav'

// Mejor que el menú de Compy (un nivel a la vez, sin saber qué hay): todo a la vista,
// agrupado, con cuántos productos tiene cada categoría.
const GROUPS: [string, typeof Package, string[]][] = [
  ['Tecnología y electro', Desktop, ['tecnologia', 'electrodomesticos']],
  ['Moda y deporte', Dress, ['moda', 'calzado', 'deportes']],
  ['Hogar y construcción', House, ['muebles', 'menaje', 'limpieza', 'herramientas', 'construccion', 'electricidad', 'gasfiteria', 'jardin']],
  ['Supermercado', ShoppingCart, ['alimentos', 'bebidas', 'carnes', 'congelados', 'frutas_verduras', 'lacteos', 'licores', 'panaderia']],
  ['Bebés, salud y juguetes', Baby, ['bebes', 'juguetes', 'salud', 'cuidado_personal']],
]

export function CategoryMenu() {
  const [cats, setCats] = useState<Category[]>([])
  const [counts, setCounts] = useState<Record<string, number>>({})
  const [open, setOpen] = useState(false)
  useEffect(() => {
    if (!open || cats.length) return
    api.categories().then(setCats).catch(() => {})
    api.products({ ...EMPTY_FILTERS }).then((d) => setCounts(d.facets?.categories ?? {})).catch(() => {})
  }, [open])
  const name = Object.fromEntries(cats.map((c) => [c.slug, c.name]))
  const known = new Set(GROUPS.flatMap(([, , s]) => s))
  const others = cats.filter((c) => !known.has(c.slug)).map((c) => c.slug)
  const groups = [...GROUPS, ...(others.length ? [['Otros', Package, others] as (typeof GROUPS)[number]] : [])]

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="sm"><SquaresFour size={16} weight="duotone" /> Categorías <CaretDown size={12} /></Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[min(92vw,760px)] p-0 rounded-2xl">
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-5 p-6">
          {groups.map(([title, Icon, slugs]) => {
            const items = slugs.filter((s) => name[s])
            if (!items.length) return null
            return (
              <div key={title} className="space-y-2">
                <h3 className="flex items-center gap-2 text-sm font-semibold"><Icon size={18} weight="duotone" className="text-saving" /> {title}</h3>
                <ul className="space-y-0.5">
                  {items.map((s) => (
                    <li key={s}>
                      <a href={searchLink({ categories: s, sort: 'oferta' })} onClick={() => setOpen(false)}
                        className="flex items-center justify-between rounded-lg px-2 py-1.5 text-sm hover:bg-muted">
                        <span>{name[s]}</span>
                        <span className="text-xs text-muted-foreground tabular">{counts[s] ? counts[s].toLocaleString('es-PE') : ''}</span>
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )
          })}
        </div>
      </PopoverContent>
    </Popover>
  )
}
