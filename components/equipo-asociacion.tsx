'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { BotonConfirmar } from '@/components/boton-confirmar'
import { MensajeError } from '@/components/ui/mensaje-error'
import { mostrarInsignia, salirDelEquipo } from '@/app/dashboard/asociacion/actions'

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

/**
 * La insignia «Equipo de X» en tu perfil y en tu tarjeta de voluntario. Apagada
 * de serie: decir de qué asociación eres es decir algo de ti, y lo decides tú.
 */
export function InsigniaEnPerfil({ organizacionId, nombre, activa }: { organizacionId: string; nombre: string; activa: boolean }) {
  const router = useRouter()
  const [valor, setValor] = useState(activa)
  const [error, setError] = useState<string | null>(null)
  return (
    <div>
      <label className="flex cursor-pointer items-start gap-2 text-sm">
        <input
          type="checkbox"
          checked={valor}
          onChange={async (e) => {
            const nuevo = e.target.checked
            setValor(nuevo)
            const res = await mostrarInsignia(organizacionId, nuevo)
            if (res.error) {
              setValor(!nuevo)
              setError(res.error)
            } else router.refresh()
          }}
          className="mt-0.5 size-4"
        />
        <span>Mostrar «Equipo de {nombre}» en mi perfil</span>
      </label>
      <MensajeError pequeno>{error}</MensajeError>
    </div>
  )
}
