import Link from 'next/link'
import { HeartHandshake } from 'lucide-react'
import { TituloSeccion } from '@/components/pagina'
import type { AsociacionPublica } from '@/lib/asociaciones'
import { LogoAsociacion } from '@/components/logo-asociacion'

/**
 * En Inicio: las asociaciones de tus temas con sus grupos o, si no hay ninguna
 * de tus temas, unas pocas de las que hay: la ficha de una asociación (su
 * descripción, su web, cómo contactar) se ve aunque aún no tenga grupos.
 */
export function AsociacionesDeTusTemas({
  asociaciones,
  deTusTemas = true,
}: {
  asociaciones: AsociacionPublica[]
  deTusTemas?: boolean
}) {
  if (asociaciones.length === 0) return null
  return (
    <section>
      <TituloSeccion
        descripcion={
          deTusTemas
            ? 'Entidades revisadas por metoo que llevan grupos de tu tema.'
            : 'Entidades revisadas por metoo que acompañan a personas en estos temas.'
        }
        accion={
          <Link href="/asociaciones" prefetch className="text-sm text-muted-foreground underline hover:text-foreground">
            Ver todas
          </Link>
        }
      >
        <HeartHandshake /> {deTusTemas ? 'Asociaciones de tus temas' : 'Asociaciones'}
      </TituloSeccion>
      <div className="grid gap-3 sm:grid-cols-2">
        {asociaciones.map((a) => (
          <Link key={a.slug} href={`/asociaciones/${a.slug}`} className="rounded-xl border border-border p-4 transition-colors hover:bg-muted/40">
            <div className="flex items-center gap-3">
              <LogoAsociacion nombre={a.nombre} url={a.logo_url} tamano={40} />
              <div className="min-w-0">
                <p className="truncate font-semibold">{a.nombre}</p>
                {a.provincia && <p className="text-xs text-muted-foreground">{a.provincia}</p>}
              </div>
            </div>
            {a.descripcion && <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{a.descripcion}</p>}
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
