'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { MensajeError } from '@/components/ui/mensaje-error'
import { cn } from '@/lib/utils'
import type { ResultadoAccion } from '@/lib/acciones'

/**
 * Un botón que pregunta antes de hacer algo que no se deshace (sacar a alguien,
 * salir de un grupo o de un equipo) y, si sale bien, refresca la pantalla. Si
 * falla, el error sale debajo. Antes cada uno lo hacía a su manera: unos con
 * `alert`, otros debajo y otros sin decir nada.
 */
export function BotonConfirmar({
  pregunta,
  accion,
  children,
  variant = 'outline',
  size = 'sm',
  className,
}: {
  pregunta: string
  accion: () => Promise<ResultadoAccion | undefined>
  children: React.ReactNode
  variant?: 'outline' | 'default' | 'destructive'
  size?: 'sm' | 'default'
  className?: string
}) {
  const router = useRouter()
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function hacer() {
    if (!window.confirm(pregunta)) return
    setOcupado(true)
    setError(null)
    const res = await accion()
    setOcupado(false)
    if (res?.error) setError(res.error)
    else router.refresh()
  }

  return (
    <span className={cn('inline-flex shrink-0 flex-col items-end gap-1', className)}>
      <Button size={size} variant={variant} onClick={hacer} disabled={ocupado}>
        {children}
      </Button>
      <MensajeError pequeno className="max-w-56 text-right">
        {error}
      </MensajeError>
    </span>
  )
}
