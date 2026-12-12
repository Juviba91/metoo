'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Etiqueta } from '@/components/etiqueta'
import { fecha } from '@/lib/fechas'
import type { EstadoAsociacion } from '@/lib/asociaciones'
import { revisarAsociacion } from './actions'
import { MensajeError } from '@/components/ui/mensaje-error'

type Fila = {
  id: string
  nombre: string
  nombreLegal: string | null
  cif: string | null
  web: string | null
  email: string | null
  descripcion: string | null
  slug: string | null
  estado: EstadoAsociacion
  solicitadaEn: string
  temas: string[]
  equipo: number
  grupos: number
}

const ESTADO: Record<EstadoAsociacion, string> = {
  pendiente: 'Pendiente',
  aprobada: 'Aprobada',
  rechazada: 'Rechazada',
  baja: 'De baja',
}

/**
 * Las asociaciones, las pendientes primero. Antes de aprobar: comprobar el CIF
 * (p. ej. en el registro de asociaciones) y que la web y el correo son suyos.
 */
export function Asociaciones({ asociaciones }: { asociaciones: Fila[] }) {
  const orden: EstadoAsociacion[] = ['pendiente', 'aprobada', 'rechazada', 'baja']
  const lista = [...asociaciones].sort((a, b) => orden.indexOf(a.estado) - orden.indexOf(b.estado))

  if (lista.length === 0) return <p className="text-sm text-muted-foreground">Todavía no se ha dado de alta ninguna.</p>

  return (
    <ul className="space-y-3">
      {lista.map((a) => (
        <Asociacion key={a.id} a={a} />
      ))}
    </ul>
  )
}

function Asociacion({ a }: { a: Fila }) {
  const router = useRouter()
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function revisar(aprobar: boolean) {
    const pregunta = aprobar
      ? `¿Aprobar ${a.nombre}? Le llegará un correo y aparecerá en /asociaciones.`
      : `¿${a.estado === 'aprobada' ? 'Retirar la aprobación a' : 'Rechazar'} ${a.nombre}? Se cerrarán sus grupos y le llegará un correo.`
    if (!window.confirm(pregunta)) return
    setOcupado(true)
    setError(null)
    const res = await revisarAsociacion(a.id, aprobar)
    setOcupado(false)
    if (res.error) setError(res.error)
    else router.refresh()
  }

  return (
    <li className="space-y-2 rounded-xl border border-border p-4 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <p className="font-semibold">{a.nombre}</p>
        <Etiqueta>{ESTADO[a.estado]}</Etiqueta>
        <span className="text-xs text-muted-foreground">Alta: {fecha(a.solicitadaEn)}</span>
      </div>
      <dl className="grid gap-x-4 gap-y-1 text-xs sm:grid-cols-[auto_1fr]">
        <dt className="text-muted-foreground">Nombre legal</dt>
        <dd>{a.nombreLegal ?? '—'}</dd>
        <dt className="text-muted-foreground">CIF</dt>
        <dd className="font-mono">{a.cif ?? '—'}</dd>
        <dt className="text-muted-foreground">Contacto</dt>
        <dd>{a.email ?? '—'}</dd>
        <dt className="text-muted-foreground">Web</dt>
        <dd>
          {a.web ? (
            <a href={a.web} target="_blank" rel="noopener noreferrer" className="underline">
              {a.web}
            </a>
          ) : (
            '—'
          )}
        </dd>
        <dt className="text-muted-foreground">Temas</dt>
        <dd>{a.temas.join(', ') || '—'}</dd>
        <dt className="text-muted-foreground">Equipo y grupos</dt>
        <dd>
          {a.equipo} {a.equipo === 1 ? 'persona' : 'personas'} · {a.grupos} {a.grupos === 1 ? 'grupo' : 'grupos'}
        </dd>
      </dl>
      {a.descripcion && <p className="whitespace-pre-line text-xs leading-relaxed text-muted-foreground">{a.descripcion}</p>}
      <div className="flex flex-wrap items-center gap-2 pt-1">
        {a.estado !== 'aprobada' && a.estado !== 'baja' && (
          <Button size="sm" onClick={() => revisar(true)} disabled={ocupado}>
            Aprobar
          </Button>
        )}
        {(a.estado === 'pendiente' || a.estado === 'aprobada') && (
          <Button size="sm" variant="outline" onClick={() => revisar(false)} disabled={ocupado}>
            {a.estado === 'aprobada' ? 'Retirar aprobación' : 'Rechazar'}
          </Button>
        )}
        {a.estado === 'aprobada' && a.slug && (
          <Link href={`/asociaciones/${a.slug}`} className="text-xs text-muted-foreground underline">
            Ver ficha
          </Link>
        )}
      </div>
      <MensajeError pequeno>{error}</MensajeError>
    </li>
  )
}
