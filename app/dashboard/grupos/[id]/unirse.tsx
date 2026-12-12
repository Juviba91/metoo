'use client'

import { useRouter } from 'next/navigation'
import { AceptarCondiciones } from '@/components/aceptar-condiciones'
import { unirseAGrupo } from '../actions'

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
