import Link from 'next/link'
import { HandHeart } from 'lucide-react'
import { LogoAsociacion } from '@/components/logo-asociacion'
import { MODALIDADES } from '@/lib/provincias'
import type { AsociacionPublica } from '@/lib/asociaciones'

/** Una asociación: en el directorio, en las páginas por tema o provincia y en Inicio. */
export function TarjetaAsociacion({ a }: { a: AsociacionPublica }) {
  return (
    <Link
      href={`/asociaciones/${a.slug}`}
      className="flex flex-col gap-2 rounded-xl border border-border p-4 transition-colors hover:bg-muted/40"
    >
      <div className="flex items-center gap-3">
        <LogoAsociacion nombre={a.nombre} url={a.logo_url} tamano={44} />
        <div className="min-w-0">
          <p className="truncate font-semibold">{a.nombre}</p>
          {(a.provincia || a.modalidad) && (
            <p className="text-xs text-muted-foreground">
              {[a.provincia, a.modalidad ? MODALIDADES[a.modalidad] : null].filter(Boolean).join(' · ')}
            </p>
          )}
        </div>
      </div>
      {a.descripcion && <p className="line-clamp-2 text-sm leading-relaxed text-muted-foreground">{a.descripcion}</p>}
      <p className="mt-auto text-xs text-muted-foreground">
        {a.temas.map((t) => `#${t.label}`).join(' · ')}
        {a.grupos.length > 0 && ` · ${a.grupos.length} ${a.grupos.length === 1 ? 'grupo abierto' : 'grupos abiertos'}`}
        {a.encuentros.length > 0 && ` · ${a.encuentros.length} ${a.encuentros.length === 1 ? 'encuentro' : 'encuentros'}`}
      </p>
      {a.busca_voluntarios && (
        <p className="flex items-center gap-1 text-xs font-medium text-primary">
          <HandHeart className="size-3.5" /> Buscan voluntarios
        </p>
      )}
    </Link>
  )
}
