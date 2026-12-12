'use client'

import { useEffect } from 'react'
import Link from 'next/link'
import { CAJA_AVISO } from '@/components/ui/aviso'
import { cn } from '@/lib/utils'

/**
 * La tarjeta de «Antes de acompañar», solo la primera vez en este dispositivo.
 * Al pintarse avisa al servidor (cookie) para no volver a salir; la guía sigue
 * al alcance en Mi perfil.
 */
export function GuiaPrimeraVez() {
  useEffect(() => {
    fetch('/api/guia-vista', { method: 'POST' }).catch(() => {})
  }, [])

  return (
    <Link
      href="/dashboard/acompanar"
      className={cn(CAJA_AVISO, 'block transition-colors hover:bg-amber-50 dark:hover:bg-amber-950/40')}
    >
      <p className="text-sm font-semibold">Antes de acompañar: cinco claves</p>
      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
        Dos minutos. Qué hacer si alguien está en riesgo, qué no decir y cómo cuidarte tú. →
      </p>
    </Link>
  )
}
