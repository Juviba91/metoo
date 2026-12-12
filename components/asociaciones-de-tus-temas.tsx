import Link from 'next/link'
import { HeartHandshake } from 'lucide-react'
import { TituloSeccion } from '@/components/pagina'
import type { AsociacionPublica } from '@/lib/asociaciones'

/** En Inicio, a quien busca apoyo: asociaciones de sus temas, con sus grupos. */
export function AsociacionesDeTusTemas({ asociaciones }: { asociaciones: AsociacionPublica[] }) {
  if (asociaciones.length === 0) return null
  return (
    <section>
      <TituloSeccion
        descripcion="Entidades revisadas por metoo que llevan grupos de tu tema, con su equipo."
        accion={
          <Link href="/asociaciones" prefetch className="text-sm text-muted-foreground underline hover:text-foreground">
            Ver todas
          </Link>
        }
      >
        <HeartHandshake /> Asociaciones de tus temas
      </TituloSeccion>
      <div className="grid gap-3 sm:grid-cols-2">
        {asociaciones.map((a) => (
          <Link key={a.slug} href={`/asociaciones/${a.slug}`} className="rounded-xl border border-border p-4 transition-colors hover:bg-muted/40">
            <p className="font-semibold">{a.nombre}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {a.temas.map((t) => `#${t.label}`).join(' · ')}
              {a.grupos.length > 0 && ` · ${a.grupos.length} ${a.grupos.length === 1 ? 'grupo' : 'grupos'}`}
              {a.encuentros.length > 0 && ` · ${a.encuentros.length} ${a.encuentros.length === 1 ? 'encuentro' : 'encuentros'}`}
            </p>
          </Link>
        ))}
      </div>
    </section>
  )
}
