'use client'

import { useRouter } from 'next/navigation'
import { AceptarCondiciones } from '@/components/aceptar-condiciones'
import { BotonConfirmar } from '@/components/boton-confirmar'
import { retirarSolicitud, solicitarEntrada, unirseAGrupo } from '../actions'

/** Entrar en un grupo: aquí te ve más gente y la asociación lo ve todo. */
export function UnirseAGrupo({ grupoId, codigo, condiciones }: { grupoId: string; codigo: string | null; condiciones: string[] }) {
  const router = useRouter()
  return (
    <AceptarCondiciones
      condiciones={condiciones}
      casilla="Lo entiendo y quiero entrar en el grupo."
      boton="Entrar en el grupo"
      botonEnviando="Entrando…"
      aceptar={(acepto) => unirseAGrupo(grupoId, codigo, acepto)}
      alTerminar={() => router.refresh()}
    />
  )
}

/** En un grupo con solicitud: las condiciones se aceptan al pedir. */
export function PedirEntrada({ grupoId, condiciones }: { grupoId: string; condiciones: string[] }) {
  const router = useRouter()
  return (
    <AceptarCondiciones
      condiciones={condiciones}
      casilla="Lo entiendo y quiero pedir entrar en el grupo."
      boton="Pedir entrar"
      botonEnviando="Enviando…"
      aceptar={(acepto) => solicitarEntrada(grupoId, acepto)}
      alTerminar={() => router.refresh()}
    />
  )
}

export function RetirarSolicitud({ grupoId }: { grupoId: string }) {
  return (
    <BotonConfirmar pregunta="¿Retirar la solicitud?" accion={() => retirarSolicitud(grupoId)} className="items-start">
      Retirar la solicitud
    </BotonConfirmar>
  )
}
