import Link from 'next/link'
import { BadgeCheck } from 'lucide-react'

/** «Equipo de Asociación X», con enlace a su ficha. Solo sale si la persona la activa. */
export function InsigniaAsociacion({ insignia }: { insignia: { nombre: string; slug: string | null } }) {
  const contenido = (
    <>
      <BadgeCheck className="size-3.5 shrink-0" /> Equipo de {insignia.nombre}
    </>
  )
  const clase = 'mt-1 inline-flex items-center gap-1 text-xs text-primary'
  return insignia.slug ? (
    <Link href={`/asociaciones/${insignia.slug}`} className={`${clase} hover:underline`}>
      {contenido}
    </Link>
  ) : (
    <span className={clase}>{contenido}</span>
  )
}
