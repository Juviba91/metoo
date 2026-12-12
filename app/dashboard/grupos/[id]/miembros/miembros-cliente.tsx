'use client'

import { BotonConfirmar } from '@/components/boton-confirmar'
import { BotonCopiar } from '@/components/boton-copiar'
import { expulsarDeGrupo, salirDeGrupo } from '../../actions'

export function EnlaceInvitacion({ enlace, abierto }: { enlace: string; abierto: boolean }) {
  return (
    <section className="rounded-xl border border-border p-4">
      <h2 className="mb-1 font-semibold">Enlace de invitación</h2>
      <p className="mb-3 text-xs text-muted-foreground">
        {abierto
          ? 'El grupo es abierto, pero con este enlace se llega directo. Pásalo a quien quieras.'
          : 'El grupo es solo con invitación: se entra con este enlace. Pásalo solo a quien quieras dentro.'}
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
