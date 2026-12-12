'use client'

import { BotonConfirmar } from '@/components/boton-confirmar'
import { salirDelEquipo } from '@/app/dashboard/asociacion/actions'

/** «Salir del equipo de X»: dejas de llevar sus grupos y sales de ellos. */
export function SalirDelEquipo({ organizacionId, nombre }: { organizacionId: string; nombre: string }) {
  return (
    <BotonConfirmar
      pregunta={`Dejarás de llevar los grupos de ${nombre} y saldrás de ellos. ¿Seguir?`}
      accion={() => salirDelEquipo(organizacionId)}
    >
      Salir del equipo
    </BotonConfirmar>
  )
}
