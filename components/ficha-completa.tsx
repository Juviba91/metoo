import Link from 'next/link'
import { CheckCircle2, Circle, ListChecks } from 'lucide-react'
import { TituloSeccion } from '@/components/pagina'
import type { Paso } from '@/lib/ficha-completa'

/** «Completa tu ficha»: los pasos que faltan, con su enlace. Desaparece al acabar. */
export function FichaCompleta({ pasos }: { pasos: Paso[] }) {
  const hechos = pasos.filter((p) => p.hecho).length
  if (hechos === pasos.length) return null
  const pct = Math.round((hechos / pasos.length) * 100)
  return (
    <section>
      <TituloSeccion descripcion={hechos >= pasos.length - 2 ? 'Os falta poco.' : 'Lo que hace que la gente os encuentre y se quede.'}>
        <ListChecks /> Completad vuestra ficha
      </TituloSeccion>
      <div className="rounded-xl border border-border p-4">
        <div className="mb-3 flex items-center gap-3">
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
            <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
          </div>
          <span className="text-xs tabular-nums text-muted-foreground">
            {hechos} de {pasos.length}
          </span>
        </div>
        <ul className="space-y-1.5 text-sm">
          {pasos.map((p) => (
            <li key={p.clave}>
              {p.hecho ? (
                <span className="flex items-center gap-2 text-muted-foreground line-through">
                  <CheckCircle2 className="size-4 shrink-0 text-primary" /> {p.texto}
                </span>
              ) : (
                <Link href={p.href} className="flex items-center gap-2 hover:underline">
                  <Circle className="size-4 shrink-0 text-muted-foreground" /> {p.texto}
                </Link>
              )}
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
