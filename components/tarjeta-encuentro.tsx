import Link from 'next/link'
import { CalendarDays, MapPin, Video } from 'lucide-react'
import { Etiqueta } from '@/components/etiqueta'
import { cuandoEs } from '@/lib/fechas'
import { MODALIDAD, textoPlazas } from '@/lib/encuentros'
import type { EncuentroFila } from '@/types/database'

/** Un encuentro en una lista: cuándo, de quién, cómo y cuántas plazas quedan. */
export function TarjetaEncuentro({ encuentro: e, conAsociacion = false }: { encuentro: EncuentroFila; conAsociacion?: boolean }) {
  const Icono = e.modalidad === 'online' ? Video : MapPin
  return (
    <Link
      href={`/dashboard/encuentros/${e.id}`}
      prefetch
      className="flex flex-col gap-1.5 rounded-xl border border-border p-4 transition-colors hover:bg-muted/40"
    >
      <div className="flex flex-wrap items-center gap-2">
        <p className="font-semibold">{e.titulo}</p>
        {e.cancelado ? <Etiqueta>Cancelado</Etiqueta> : e.me_apunte && <Etiqueta>Vas</Etiqueta>}
      </div>
      <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
        <CalendarDays className="size-4 shrink-0" /> {cuandoEs(e.empieza_en)}
      </p>
      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Icono className="size-3.5 shrink-0" />
        {MODALIDAD[e.modalidad]} · {textoPlazas(e.plazas, e.apuntados)}
        {conAsociacion && ` · ${e.grupo ?? e.organizacion}`}
      </p>
    </Link>
  )
}
