import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { ArrowDown, Fire, Heart, MagnifyingGlass, Siren, Stack, TelegramLogo, X } from '@phosphor-icons/react'
import '@fontsource-variable/geist'
import './styles.css'
import { Landing } from '@/pages/Landing'
import { Home } from '@/pages/Home'
import { ProductPage } from '@/pages/ProductPage'
import { LogoOptions } from '@/pages/LogoOptions'
import { Favorites } from '@/pages/Favorites'
import { NotSent } from '@/pages/NotSent'
import { CategoryMenu } from '@/components/CategoryMenu'
import { useFavorites } from '@/favorites'
import { Logo } from '@/components/Logo'
import { Loader } from '@/components/Loader'
import { Button } from '@/components/ui/button'
import { TooltipProvider } from '@/components/ui/tooltip'
import { go, searchLink } from '@/nav'

// Rutas con el hash: #/  ·  #/buscar?q=iphone&top=1  ·  #/producto/123
function useRoute() {
  const [hash, setHash] = useState(location.hash || '#/')
  useEffect(() => {
    const on = () => { setHash(location.hash || '#/'); scrollTo(0, 0) }
    addEventListener('hashchange', on)
    return () => removeEventListener('hashchange', on)
  }, [])
  return hash
}

const QUICK = [
  ['Errores de precio', Siren, { errores: '1', sort: 'oferta' }],
  ['Top ofertas', Fire, { top: '1', sort: 'oferta', min_price: '30' }],
  ['Bajaron hoy', ArrowDown, { bajaron: '1', sort: 'oferta' }],
  ['En varias tiendas', Stack, { multi: '1' }],
] as const

function Header({ query }: { query: string }) {
  const [draft, setDraft] = useState(query)
  const favs = useFavorites().list.length
  useEffect(() => setDraft(query), [query])
  return (
    <header className="sticky top-0 z-30 border-b bg-background">
      <div className="max-w-6xl mx-auto px-4 py-2.5 md:py-0 md:h-16 flex flex-wrap md:flex-nowrap items-center gap-x-6 gap-y-2.5">
        <Logo size={26} />
        <form role="search" className="order-last md:order-none basis-full md:basis-auto flex-1 max-w-xl relative"
          onSubmit={(e) => { e.preventDefault(); go(searchLink({ q: draft.trim() })) }}>
          <MagnifyingGlass size={18} weight="duotone" className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input type="search" value={draft} onChange={(e) => setDraft(e.target.value)} aria-label="Buscar productos"
            placeholder="¿Qué quieres comparar?"
            className="w-full h-10 rounded-full bg-muted pl-10 pr-9 text-sm outline-none ring-ring/30 focus:bg-background focus:ring-2 transition" />
          {draft && (
            <button type="button" aria-label="Borrar" onClick={() => setDraft('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"><X size={14} /></button>
          )}
        </form>
        <nav className="hidden lg:flex items-center gap-1" aria-label="Accesos rápidos">
          <CategoryMenu />
          {QUICK.slice(0, 2).map(([label, Icon, params]) => (
            <Button key={label} variant="ghost" size="sm" asChild>
              <a href={searchLink(params)}><Icon size={16} weight="duotone" /> {label}</a>
            </Button>
          ))}
          <Button variant="ghost" size="sm" asChild>
            <a href="#/no-llegaron"><TelegramLogo size={16} weight="duotone" /> No llegaron al grupo</a>
          </Button>
        </nav>
        <Button variant="ghost" size="icon" asChild className="relative shrink-0 ml-auto md:ml-0">
          <a href="#/favoritos" aria-label={`Favoritos (${favs})`}>
            <Heart size={20} weight="duotone" />
            {favs > 0 && <span className="absolute -top-0.5 -right-0.5 grid size-4 place-items-center rounded-full bg-deal text-[10px] font-semibold text-white">{favs}</span>}
          </a>
        </Button>
      </div>
      <nav className="lg:hidden flex gap-2 overflow-x-auto scroll-row scroll-px-4 px-4 pb-2.5 -mt-0.5" aria-label="Accesos rápidos">
        {QUICK.map(([label, Icon, params]) => (
          <a key={label} href={searchLink(params)}
            className="shrink-0 inline-flex items-center gap-1.5 rounded-full bg-muted px-3 py-1.5 text-xs font-medium">
            <Icon size={14} weight="duotone" /> {label}
          </a>
        ))}
        <a href="#/no-llegaron" className="shrink-0 inline-flex items-center gap-1.5 rounded-full bg-muted px-3 py-1.5 text-xs font-medium">
          <TelegramLogo size={14} weight="duotone" /> No llegaron al grupo
        </a>
      </nav>
    </header>
  )
}

function Footer() {
  return (
    <footer className="border-t mt-24 bg-muted/40">
      <div className="max-w-6xl mx-auto px-4 py-12 grid gap-10 md:grid-cols-[2fr_1fr_1fr] text-sm">
        <div className="space-y-3 max-w-sm">
          <Logo size={26} />
          <p className="text-muted-foreground">Comparamos los precios de las principales tiendas del Perú y guardamos su historial para que sepas si una oferta es de verdad.</p>
        </div>
        <div className="space-y-2">
          <h3 className="font-semibold">Explorar</h3>
          {QUICK.map(([label, , params]) => (
            <a key={label} className="block text-muted-foreground hover:text-foreground" href={searchLink(params)}>{label}</a>
          ))}
        </div>
        <div className="space-y-2">
          <h3 className="font-semibold">Avisos</h3>
          <p className="text-muted-foreground flex items-center gap-2"><TelegramLogo size={18} weight="duotone" /> Ofertas al instante en Telegram</p>
          <a className="block text-muted-foreground hover:text-foreground" href="#/no-llegaron">No llegaron al grupo</a>
        </div>
      </div>
      <div className="text-xs text-muted-foreground text-center pb-8">© {new Date().getFullYear()} Compras Perú · Precios referenciales, revisa siempre la tienda.</div>
    </footer>
  )
}

function App() {
  const hash = useRoute()
  const product = hash.match(/^#\/producto\/(\d+)/)
  const search = hash.startsWith('#/buscar')
  const params = new URLSearchParams(search ? hash.split('?')[1] ?? '' : '')
  return (
    <TooltipProvider>
      <div className="min-h-screen flex flex-col">
        <Header query={params.get('q') ?? ''} />
        <main className="flex-1">
          {hash.startsWith('#/logos') ? <LogoOptions />
            : hash.startsWith('#/favoritos') ? <Favorites />
            : hash.startsWith('#/no-llegaron') ? <NotSent />
            : product ? <ProductPage id={Number(product[1])} />
            : search ? <Home params={params} key={hash} />
            : <Landing />}
        </main>
        <Footer />
      </div>
      <Loader />
    </TooltipProvider>
  )
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
