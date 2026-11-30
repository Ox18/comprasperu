import { LOGO_OPTIONS, Wordmark } from '@/components/LogoMarks'

/** #/logos: las 4 propuestas en tamaño de encabezado, grande, en fondo oscuro y como ícono de app. */
export function LogoOptions() {
  return (
    <div className="max-w-5xl mx-auto px-4 py-12 space-y-8">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">Propuestas de logo · ronda 2</h1>
        <p className="text-muted-foreground">Cada una en el encabezado, en grande, sobre fondo oscuro y como ícono de app.</p>
      </div>
      <div className="grid md:grid-cols-2 gap-6">
        {LOGO_OPTIONS.map(({ key, name, Mark, word }) => (
          <div key={key} className="rounded-3xl border overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b">
              <span className="flex items-center gap-2.5"><Mark size={34} /><Wordmark style={word} size={21} /></span>
              <span className="text-xs text-muted-foreground">en el encabezado</span>
            </div>
            <div className="grid place-items-center py-12 bg-muted/30">
              <span className="flex items-center gap-4"><Mark size={72} /><Wordmark style={word} size={44} /></span>
            </div>
            <div className="grid grid-cols-[1fr_auto] items-center bg-foreground px-6 py-5">
              <span className="flex items-center gap-2.5"><Mark size={30} dark /><Wordmark style={word} size={19} light /></span>
              <span className="rounded-2xl bg-white p-2 shadow">{key === '4' ? <span className="grid size-10 place-items-center text-2xl font-bold tracking-tighter">c</span> : <Mark size={40} />}</span>
            </div>
            <div className="px-6 py-3 text-sm font-medium">Opción {key} · {name}</div>
          </div>
        ))}
      </div>
    </div>
  )
}
