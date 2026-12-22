import Link from 'next/link'
import { HeartHandshake } from 'lucide-react'
import { TituloSeccion } from '@/components/pagina'
import type { AsociacionPublica } from '@/lib/asociaciones'
import { TarjetaAsociacion } from '@/components/tarjeta-asociacion'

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
          <TarjetaAsociacion key={a.slug} a={a} />
        ))}
      </div>
    </section>
  )
}
