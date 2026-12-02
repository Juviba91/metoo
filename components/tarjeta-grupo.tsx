import Link from 'next/link'
import type { GrupoVisible } from '@/lib/grupos'

/** Un grupo en una lista (Grupos y Chats): nombre, tema, organización y si hay algo nuevo. */
export function TarjetaGrupo({ grupo: g }: { grupo: GrupoVisible }) {
  return (
    <Link
      href={`/dashboard/grupos/${g.id}`}
      className="flex min-w-0 flex-col rounded-xl border border-border p-4 transition-colors hover:bg-muted/40"
    >
      <div className="flex items-start justify-between gap-2">
        <p className="font-semibold">{g.nombre}</p>
        {g.sin_leer && <span className="mt-1.5 size-2.5 shrink-0 rounded-full bg-primary" aria-label="Sin leer" />}
      </div>
      <p className="mt-0.5 text-xs text-muted-foreground">
        #{g.tema} · {g.organizacion} · {g.miembros} {Number(g.miembros) === 1 ? 'persona' : 'personas'}
        {!g.abierto && ' · Con invitación'}
      </p>
      {g.descripcion && <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">{g.descripcion}</p>}
    </Link>
  )
}
