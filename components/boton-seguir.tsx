'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Check, Plus } from 'lucide-react'
import { Button, buttonVariants } from '@/components/ui/button'
import { seguirAsociacion } from '@/app/asociaciones/actions'
import { MensajeError } from '@/components/ui/mensaje-error'
import { cn } from '@/lib/utils'

/** «Seguir» de la ficha de una asociación. Sin sesión, lleva a entrar. */
export function BotonSeguir({ slug, siguiendo: inicial, conSesion }: { slug: string; siguiendo: boolean; conSesion: boolean }) {
  const [siguiendo, setSiguiendo] = useState(inicial)
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!conSesion) {
    return (
      <Link href={`/auth/login?next=/asociaciones/${slug}`} className={cn(buttonVariants({ size: 'sm' }), 'w-full gap-1.5')}>
        <Plus className="size-4" /> Seguir
      </Link>
    )
  }

  async function cambiar() {
    setOcupado(true)
    setError(null)
    const res = await seguirAsociacion(slug, !siguiendo)
    setOcupado(false)
    if (res.error) setError(res.error)
    else setSiguiendo(!siguiendo)
  }

  return (
    <>
      <Button size="sm" variant={siguiendo ? 'outline' : 'default'} className="w-full gap-1.5" onClick={cambiar} disabled={ocupado}>
        {siguiendo ? <Check className="size-4" /> : <Plus className="size-4" />}
        {siguiendo ? 'Siguiendo' : 'Seguir'}
      </Button>
      <MensajeError pequeno className="mt-1 text-center">{error}</MensajeError>
    </>
  )
}
