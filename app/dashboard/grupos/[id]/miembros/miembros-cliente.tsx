'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { AREA } from '@/components/ui/campo'
import { MensajeResultado } from '@/components/ui/mensaje-error'
import { BotonConfirmar } from '@/components/boton-confirmar'
import { BotonCopiar } from '@/components/boton-copiar'
import { ElegirAcceso } from '@/components/elegir-acceso'
import { LIMITE_BIENVENIDA, type Acceso } from '@/lib/grupos'
import { ajustesGrupo, expulsarDeGrupo, responderSolicitud, salirDeGrupo } from '../../actions'

const TEXTO_ENLACE: Record<Acceso, string> = {
  abierto: 'El grupo es abierto, pero con este enlace se llega directo. Pásalo a quien quieras.',
  solicitud: 'Con este enlace se entra directo, sin pedirlo. Pásalo solo a quien queráis dentro.',
  invitacion: 'El grupo es solo con invitación: se entra con este enlace. Pásalo solo a quien quieras dentro.',
}

export function EnlaceInvitacion({ enlace, acceso }: { enlace: string; acceso: Acceso }) {
  return (
    <section className="rounded-xl border border-border p-4">
      <h2 className="mb-1 font-semibold">Enlace de invitación</h2>
      <p className="mb-3 text-xs text-muted-foreground">
        {TEXTO_ENLACE[acceso]}
      </p>
      <div className="flex gap-2">
        <input readOnly value={enlace} aria-label="Enlace de invitación" className="min-w-0 flex-1 rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs" />
        <BotonCopiar texto={enlace} />
      </div>
    </section>
  )
}

export function Expulsar({ grupoId, perfilId, alias }: { grupoId: string; perfilId: string; alias: string }) {
  return (
    <BotonConfirmar pregunta={`¿Sacar a ${alias} del grupo? No podrá volver a entrar.`} accion={() => expulsarDeGrupo(grupoId, perfilId)}>
      Sacar
    </BotonConfirmar>
  )
}

/** Si sale bien, la acción redirige a la lista de grupos. */
export function SalirDelGrupo({ grupoId }: { grupoId: string }) {
  return (
    <BotonConfirmar
      pregunta="¿Salir del grupo? Podrás volver a entrar si es abierto o te invitan."
      accion={() => salirDeGrupo(grupoId)}
      size="default"
      className="items-start"
    >
      Salir del grupo
    </BotonConfirmar>
  )
}

/** Aceptar entra al momento; rechazar pregunta, porque esa persona ya no podrá volver a pedirlo. */
export function ResponderSolicitud({ grupoId, perfilId, alias }: { grupoId: string; perfilId: string; alias: string }) {
  return (
    <span className="flex shrink-0 items-start gap-2">
      <BotonConfirmar pregunta={`¿Aceptar a ${alias} en el grupo?`} accion={() => responderSolicitud(grupoId, perfilId, true)} variant="default">
        Aceptar
      </BotonConfirmar>
      <BotonConfirmar pregunta={`¿Rechazar a ${alias}? No podrá volver a pedirlo.`} accion={() => responderSolicitud(grupoId, perfilId, false)}>
        Rechazar
      </BotonConfirmar>
    </span>
  )
}

/** Cómo se entra y qué se lee al llegar. Al pasar a «Cualquiera», entran las solicitudes pendientes. */
export function AjustesGrupo({ grupoId, acceso: inicial, bienvenida: bienvenidaInicial }: { grupoId: string; acceso: Acceso; bienvenida: string }) {
  const router = useRouter()
  const [acceso, setAcceso] = useState<Acceso>(inicial)
  const [bienvenida, setBienvenida] = useState(bienvenidaInicial)
  const [ocupado, setOcupado] = useState(false)
  const [aviso, setAviso] = useState<{ ok: boolean; texto: string } | null>(null)

  async function guardar(e: React.FormEvent) {
    e.preventDefault()
    setOcupado(true)
    const res = await ajustesGrupo(grupoId, acceso, bienvenida)
    setOcupado(false)
    setAviso(res.error ? { ok: false, texto: res.error } : { ok: true, texto: 'Guardado.' })
    if (!res.error) router.refresh()
  }

  return (
    <form onSubmit={guardar} className="space-y-4 rounded-xl border border-border p-4">
      <ElegirAcceso valor={acceso} onChange={setAcceso} />
      <label className="block space-y-1.5">
        <span className="text-sm font-medium">Bienvenida</span>
        <textarea value={bienvenida} onChange={(e) => setBienvenida(e.target.value)} maxLength={LIMITE_BIENVENIDA} rows={3} className={AREA} />
      </label>
      <MensajeResultado ok={aviso?.ok ?? false}>{aviso?.texto}</MensajeResultado>
      <Button type="submit" size="sm" disabled={ocupado}>
        Guardar
      </Button>
    </form>
  )
}
