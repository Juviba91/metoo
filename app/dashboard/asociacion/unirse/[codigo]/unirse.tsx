'use client'

import { AceptarCondiciones } from '@/components/aceptar-condiciones'
import { unirseAEquipo } from '../../actions'

/** Entrar en el equipo de una asociación. Si sale bien, la acción lleva a los grupos. */
export function UnirseAEquipo({ codigo, condiciones }: { codigo: string; condiciones: string[] }) {
  return (
    <AceptarCondiciones
      condiciones={condiciones}
      casilla="Lo entiendo y quiero entrar en el equipo."
      boton="Entrar en el equipo"
      botonEnviando="Entrando…"
      aceptar={(acepto) => unirseAEquipo(codigo, acepto)}
    />
  )
}
