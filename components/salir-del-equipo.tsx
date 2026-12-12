'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { salirDelEquipo } from '@/app/dashboard/asociacion/actions'

/** «Salir del equipo de X», con confirmación: dejas de estar en sus grupos. */
export function SalirDelEquipo({ organizacionId, nombre }: { organizacionId: string; nombre: string }) {
  const router = useRouter()
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function salir() {
    if (!window.confirm(`Dejarás de llevar los grupos de ${nombre} y saldrás de ellos. ¿Seguir?`)) return
    setOcupado(true)
    const res = await salirDelEquipo(organizacionId)
    setOcupado(false)
    if (res.error) setError(res.error)
    else router.refresh()
  }

  return (
    <div className="text-right">
      <Button size="sm" variant="outline" onClick={salir} disabled={ocupado}>
        Salir del equipo
      </Button>
      {error && <p className="mt-1 text-xs text-destructive">{error}</p>}
    </div>
  )
}
