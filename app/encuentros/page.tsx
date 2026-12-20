import Link from 'next/link'
import type { Metadata } from 'next'
import { CalendarDays, MapPin } from 'lucide-react'
import { MarcoPublico } from '@/components/marco-publico'
import { Pagina, CabeceraPagina } from '@/components/pagina'
import { EstadoVacio } from '@/components/estado-vacio'
import { ListaEncuentrosPublicos } from '@/components/lista-encuentros-publicos'
import { asociacionesPublicas } from '@/lib/asociaciones-publicas'
import { encuentrosPublicos, provinciasConEncuentros } from '@/lib/encuentros-publicos'

export const metadata: Metadata = {
  title: 'Encuentros de apoyo',
  description: 'Charlas, cafés y sesiones de apoyo entre iguales que organizan asociaciones en metoo, presenciales y por videollamada.',
  alternates: { canonical: '/encuentros' },
}

/** Todos los encuentros abiertos de las asociaciones, con enlace a cada provincia. */
export default async function EncuentrosPublicosPage() {
  const todos = encuentrosPublicos(await asociacionesPublicas())
  const provincias = provinciasConEncuentros(todos)
  return (
    <MarcoPublico>
      <Pagina ancho="normal">
        <CabeceraPagina titulo="Encuentros de apoyo" siempreVisible>
          Charlas, cafés y sesiones que organizan las asociaciones de metoo. Para apuntarte entras con tu alias; la
          dirección o el enlace se ve al apuntarte.
        </CabeceraPagina>
        {provincias.length > 0 && (
          <nav aria-label="Por provincia" className="flex flex-wrap items-center gap-2 text-sm">
            <MapPin className="size-4 text-muted-foreground" />
            {provincias.map((p) => (
              <Link key={p.ruta} href={p.ruta} className="rounded-full border border-border px-3 py-1 hover:bg-muted">
                {p.provincia}
              </Link>
            ))}
          </nav>
        )}
        {todos.length === 0 ? (
          <EstadoVacio icono={<CalendarDays />}>
            <p>Ahora mismo no hay encuentros convocados.</p>
          </EstadoVacio>
        ) : (
          <ListaEncuentrosPublicos encuentros={todos} />
        )}
      </Pagina>
    </MarcoPublico>
  )
}
