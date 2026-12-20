'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { MensajeError } from '@/components/ui/mensaje-error'
import { BotonConfirmar } from '@/components/boton-confirmar'
import { apuntarse, apuntarseEspera, cancelarEncuentro, desapuntarse, salirEspera } from '../actions'

export function Apuntarse({ id, lleno }: { id: string; lleno: boolean }) {
  const router = useRouter()
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState<string | null>(null)
  return (
    <div className="space-y-2">
      <Button
        className="w-full"
        disabled={ocupado}
        variant={lleno ? 'outline' : 'default'}
        onClick={async () => {
          setOcupado(true)
          setError(null)
          const res = lleno ? await apuntarseEspera(id) : await apuntarse(id)
          setOcupado(false)
          if (res.error) setError(res.error)
          else router.refresh()
        }}
      >
        {ocupado ? 'Apuntando…' : lleno ? 'No quedan plazas · Apuntarme a la lista de espera' : 'Apuntarme'}
      </Button>
      <p className="text-xs text-muted-foreground">
        {lleno
          ? 'Si alguien deja su plaza, pasa sola a la primera persona de la lista y te avisamos por correo.'
          : 'Al apuntarte, quienes vayan y la asociación verán tu alias. Te mandamos la fecha al correo.'}
      </p>
      <MensajeError pequeno>{error}</MensajeError>
    </div>
  )
}

export function Desapuntarse({ id }: { id: string }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border p-4 text-sm">
      <p className="font-medium">Vas a ir.</p>
      <BotonConfirmar pregunta="¿Quitarte del encuentro? Dejarás la plaza libre." accion={() => desapuntarse(id)}>
        No voy a ir
      </BotonConfirmar>
    </div>
  )
}

export function CancelarEncuentro({ id }: { id: string }) {
  return (
    <BotonConfirmar
      pregunta="¿Cancelar el encuentro? Avisaremos por correo a quien esté apuntado."
      accion={() => cancelarEncuentro(id)}
      variant="destructive"
      className="items-start"
    >
      Cancelar el encuentro
    </BotonConfirmar>
  )
}

export function EnEspera({ id, puesto }: { id: string; puesto: number }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border p-4 text-sm">
      <p>
        <span className="font-medium">Estás en la lista de espera</span>
        <span className="text-muted-foreground">
          {' '}
          ·{' '}
          {puesto === 1
            ? 'eres la siguiente. Si se libera una plaza, es tuya y te avisamos por correo.'
            : `puesto ${puesto}. Si te llega una plaza, te avisamos por correo.`}
        </span>
      </p>
      <BotonConfirmar pregunta="¿Salir de la lista de espera?" accion={() => salirEspera(id)}>
        Salir de la lista
      </BotonConfirmar>
    </div>
  )
}
