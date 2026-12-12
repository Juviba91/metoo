'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { MensajeError } from '@/components/ui/mensaje-error'
import { BotonConfirmar } from '@/components/boton-confirmar'
import { apuntarse, cancelarEncuentro, desapuntarse } from '../actions'

export function Apuntarse({ id, lleno }: { id: string; lleno: boolean }) {
  const router = useRouter()
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState<string | null>(null)
  return (
    <div className="space-y-2">
      <Button
        className="w-full"
        disabled={ocupado || lleno}
        onClick={async () => {
          setOcupado(true)
          setError(null)
          const res = await apuntarse(id)
          setOcupado(false)
          if (res.error) setError(res.error)
          else router.refresh()
        }}
      >
        {lleno ? 'No quedan plazas' : ocupado ? 'Apuntando…' : 'Apuntarme'}
      </Button>
      <p className="text-xs text-muted-foreground">
        Al apuntarte, quienes vayan y la asociación verán tu alias. Te mandamos la fecha al correo.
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
