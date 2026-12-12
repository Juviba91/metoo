import { MarcoAppEsqueleto } from '@/components/marco-app'
import { Pagina } from '@/components/pagina'
import { cn } from '@/lib/utils'

/**
 * Esqueletos de carga. Es lo único que trae el prefetch por defecto de
 * `<Link>` en una ruta dinámica, así que tiene que parecerse a lo que viene
 * detrás. Antes las pantallas sin uno propio heredaban el de Inicio (perfil y
 * personas que encajan), que no se parecía en nada a una lista de grupos.
 */
export function Bloque({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded bg-muted', className)} />
}

/** Título y subtítulo de la pantalla. */
export function EsqueletoCabecera() {
  return (
    <div className="space-y-2">
      <Bloque className="h-7 w-40" />
      <Bloque className="h-4 w-3/4" />
    </div>
  )
}

/** Una rejilla de tarjetas: chats, grupos, temas. */
export function EsqueletoTarjetas({ cuantas = 4 }: { cuantas?: number }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {Array.from({ length: cuantas }).map((_, i) => (
        <div key={i} className="space-y-2 rounded-xl border border-border p-4">
          <div className="flex items-center justify-between">
            <Bloque className="h-5 w-32" />
            <Bloque className="h-3 w-16" />
          </div>
          <Bloque className="h-3 w-48" />
        </div>
      ))}
    </div>
  )
}

/** La pantalla entera de una lista dentro de la app. */
export function EsqueletoPantallaLista({
  ancho = 'ancho',
  abajo = 'barra',
  cabecera = true,
}: {
  ancho?: 'estrecho' | 'normal' | 'ancho'
  abajo?: 'barra' | 'burbuja'
  cabecera?: boolean
}) {
  return (
    <MarcoAppEsqueleto>
      <Pagina ancho={ancho} abajo={abajo}>
        {cabecera && <EsqueletoCabecera />}
        <EsqueletoTarjetas />
      </Pagina>
    </MarcoAppEsqueleto>
  )
}
