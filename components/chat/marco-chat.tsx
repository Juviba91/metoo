import { SiteHeader, SiteHeaderShell } from '@/components/site-header'

const COLUMNA = 'mx-auto flex w-full max-w-4xl flex-1 flex-col md:border-x md:border-border/60'

/**
 * El marco de cualquier conversación: la cabecera del sitio y, debajo, la
 * columna de la app. En el chat ocupa la pantalla justa (`h-dvh`) para que
 * solo haga scroll la lista de mensajes; en las páginas del grupo (material,
 * miembros) crece con el contenido. Sin barra inferior: es pantalla completa.
 */
export function MarcoChat({ children, pantalla = true, esqueleto = false }: { children: React.ReactNode; pantalla?: boolean; esqueleto?: boolean }) {
  return (
    <div className={`flex flex-col bg-background ${pantalla ? 'h-dvh' : 'min-h-screen'}`}>
      {esqueleto ? <SiteHeaderShell /> : <SiteHeader />}
      <div className={`${COLUMNA} ${pantalla ? 'min-h-0' : ''}`}>{children}</div>
    </div>
  )
}

/** Lo que se ve mientras carga cualquier chat: la misma forma, para que nada salte. */
export function EsqueletoChat() {
  return (
    <MarcoChat esqueleto>
      <header className="flex shrink-0 items-center gap-2 border-b border-border/60 px-4 py-2.5">
        <div className="size-8 animate-pulse rounded-lg bg-muted" />
        <div className="space-y-1.5 px-1">
          <div className="h-4 w-28 animate-pulse rounded bg-muted" />
          <div className="h-3 w-36 animate-pulse rounded bg-muted" />
        </div>
      </header>
      <div className="min-h-0 flex-1 space-y-3 overflow-hidden px-4 py-4">
        {['w-48', 'w-36', 'w-56', 'w-32'].map((ancho, i) => (
          <div key={i} className={`flex ${i % 2 === 0 ? 'justify-start' : 'justify-end'}`}>
            <div className={`h-10 animate-pulse rounded-2xl bg-muted ${ancho}`} />
          </div>
        ))}
      </div>
      <div className="pb-safe flex shrink-0 items-center gap-2 border-t border-border px-4 pt-3">
        <div className="h-11 flex-1 animate-pulse rounded-full bg-muted" />
        <div className="size-11 animate-pulse rounded-full bg-muted" />
      </div>
    </MarcoChat>
  )
}
