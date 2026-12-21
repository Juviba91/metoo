'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { requestConnection } from '@/app/dashboard/actions'
import { Heart, Loader2, MessageCircle } from 'lucide-react'
import Link from 'next/link'
import { track } from '@vercel/analytics/react'
import { MensajeError } from '@/components/ui/mensaje-error'

export function ContactButton({
  otraId,
  alreadySent,
  connectionId: initialConnectionId,
  etiqueta = 'Contactar',
  variante = 'default',
  compacto = false,
}: {
  otraId: string
  alreadySent: boolean
  connectionId?: string
  /** Lo que dice el botón: «Contactar» (quien busca) o «Escribir» (quien acompaña). */
  etiqueta?: string
  /** Para ponerlo al lado de otro botón principal (p. ej. «Seguir»). */
  variante?: 'default' | 'outline'
  /**
   * Para una fila (no ocupa todo el ancho): el botón es del tamaño de su texto
   * y el error baja a su propia línea. Devuelve un fragmento: ponlo como hijo
   * directo de un contenedor `flex flex-wrap`.
   */
  compacto?: boolean
}) {
  const ancho = compacto ? 'shrink-0' : 'w-full'
  const [connectionId, setConnectionId] = useState<string | undefined>(initialConnectionId)
  const [sent, setSent] = useState(alreadySent)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (sent && connectionId) {
    return (
      <Link
        href={`/dashboard/chat/${connectionId}`}
        className={`flex ${ancho} items-center justify-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-80`}
      >
        <MessageCircle className="size-3.5" /> {compacto ? 'Ver chat' : 'Ver conversación →'}
      </Link>
    )
  }

  if (sent) {
    return (
      <div className={`flex ${ancho} items-center justify-center gap-1.5 rounded-lg border border-border px-3 py-2 text-sm text-muted-foreground`}>
        ✓ Solicitud enviada
      </div>
    )
  }

  async function handleClick() {
    setLoading(true)
    setError(null)
    const result = await requestConnection(otraId)
    if (result.error) {
      // El servidor redacta mensajes concretos a propósito (rechazo previo,
      // límite de solicitudes). Sustituirlos por uno genérico invitaba a
      // reintentar algo que nunca va a funcionar.
      setError(result.error)
      setLoading(false)
      return
    }
    if (result.connectionId) setConnectionId(result.connectionId)
    setSent(true)
    setLoading(false)
    track('connection_requested')
  }

  return (
    <>
      <Button size="sm" variant={variante} className={`${ancho} gap-1.5`} onClick={handleClick} disabled={loading}>
        {loading ? <Loader2 className="size-3.5 animate-spin" /> : <Heart className="size-3.5" />}
        {loading ? 'Enviando...' : etiqueta}
      </Button>
      <MensajeError pequeno className={compacto ? 'basis-full' : 'mt-1 text-center'}>{error}</MensajeError>
    </>
  )
}
