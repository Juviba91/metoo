'use client'

import { useState } from 'react'
import { Check, Copy } from 'lucide-react'
import { Button } from '@/components/ui/button'

/** Copia un texto (un enlace de invitación) y lo confirma dos segundos. */
export function BotonCopiar({ texto }: { texto: string }) {
  const [copiado, setCopiado] = useState(false)
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(texto)
          setCopiado(true)
          setTimeout(() => setCopiado(false), 2000)
        } catch {
          // Sin permiso para el portapapeles: el enlace sigue ahí para copiarlo a mano.
        }
      }}
      className="shrink-0 gap-1.5"
    >
      {copiado ? <Check className="size-4" /> : <Copy className="size-4" />}
      {copiado ? 'Copiado' : 'Copiar'}
    </Button>
  )
}
