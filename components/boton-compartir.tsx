'use client'

import { useState } from 'react'
import { Check, Share2 } from 'lucide-react'
import { Button } from '@/components/ui/button'

/**
 * Compartir un enlace: en el móvil abre el menú del sistema (WhatsApp,
 * Instagram…); donde no lo hay, copia el enlace.
 */
export function BotonCompartir({ url, titulo, texto, className }: { url: string; titulo: string; texto?: string; className?: string }) {
  const [copiado, setCopiado] = useState(false)

  async function compartir() {
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ url, title: titulo, text: texto })
        return
      } catch (e) {
        // Cancelado por la persona: no hace falta copiar.
        if (e instanceof DOMException && e.name === 'AbortError') return
      }
    }
    try {
      await navigator.clipboard.writeText(url)
      setCopiado(true)
      setTimeout(() => setCopiado(false), 2000)
    } catch {
      window.prompt('Copia el enlace:', url)
    }
  }

  return (
    <Button type="button" size="sm" variant="outline" onClick={compartir} className={className}>
      {copiado ? <Check className="size-4" /> : <Share2 className="size-4" />}
      {copiado ? 'Enlace copiado' : 'Compartir'}
    </Button>
  )
}
