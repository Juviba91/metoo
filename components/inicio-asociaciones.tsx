import Link from 'next/link'
import { CalendarDays, HandHeart } from 'lucide-react'
import { TituloSeccion } from '@/components/pagina'
import { LogoAsociacion } from '@/components/logo-asociacion'
import type { AsociacionPublica } from '@/lib/asociaciones'
import type { EncuentroDeTema } from '@/lib/derivacion'
import { cuandoEs } from '@/lib/fechas'
import { MODALIDAD, textoPlazas } from '@/lib/encuentros'

/** En Inicio, a quien acompaña: asociaciones de sus temas que buscan voluntarios. */
export function BuscanVoluntarios({ asociaciones }: { asociaciones: AsociacionPublica[] }) {
  if (asociaciones.length === 0) return null
  return (
    <section>
      <TituloSeccion descripcion="Asociaciones de los temas en los que acompañas que buscan gente que lo haya vivido.">
        <HandHeart /> Buscan voluntarios
      </TituloSeccion>
      <ul className="space-y-2">
        {asociaciones.map((a) => (
          <li key={a.slug}>
            <Link
              href={`/asociaciones/${a.slug}`}
              className="flex items-center gap-3 rounded-xl border border-primary/30 bg-primary/5 p-3 transition-colors hover:bg-primary/10"
            >
              <LogoAsociacion nombre={a.nombre} url={a.logo_url} tamano={36} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">{a.nombre}</span>
                <span className="block truncate text-xs text-muted-foreground">
                  {a.temas.map((t) => `#${t.label}`).join(' · ')}
                </span>
              </span>
              <span className="shrink-0 text-xs font-medium text-primary">Ver →</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** En Inicio y en el Feed: los próximos encuentros abiertos de tus temas. */
export function ProximosEncuentros({ encuentros }: { encuentros: EncuentroDeTema[] }) {
  if (encuentros.length === 0) return null
  return (
    <section>
      <TituloSeccion descripcion="Charlas y sesiones de asociaciones de tus temas. La dirección o el enlace se ve al apuntarte.">
        <CalendarDays /> Próximos encuentros de tu tema
      </TituloSeccion>
      <ul className="space-y-2">
        {encuentros.map((e) => (
          <li key={e.id}>
            <Link
              href={`/dashboard/encuentros/${e.id}`}
              className="block rounded-xl border border-border p-3 transition-colors hover:bg-muted/40"
            >
              <span className="block text-sm font-semibold">{e.titulo}</span>
              <span className="block text-xs text-muted-foreground">
                {cuandoEs(e.empieza_en)} · {MODALIDAD[e.modalidad]} · {textoPlazas(e.plazas, e.apuntados)} · {e.asociacion.nombre}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
