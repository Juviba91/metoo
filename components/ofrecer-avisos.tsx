'use client'

import { useEffect, useState } from 'react'
import { Bell, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { MensajeError } from '@/components/ui/mensaje-error'
import { activarLosAvisos, estadoDeLosAvisos } from '@/lib/push-cliente'

const CLAVE_DESCARTADO = 'metoo-avisos-descartado'
const DIAS_SIN_INSISTIR = 14

/**
 * «Te avisamos cuando conteste», justo cuando hay una conversación pedida.
 *
 * Los avisos al móvil solo se podían activar en Ajustes y nadie los tenía (0
 * dispositivos). Es el momento en que tienen sentido: quien acaba de pedir
 * hablar con alguien no se entera de la respuesta hasta que abre la app.
 *
 * Solo sale si en ESTE dispositivo se pueden activar y no lo están: en iPhone
 * sin instalar, con los avisos bloqueados o sin soporte, no se enseña un botón
 * que no haría nada (Ajustes ya lo explica). «Ahora no» lo guarda 14 días.
 */
export function OfrecerAvisos() {
  const [visible, setVisible] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const clave = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY

  useEffect(() => {
    let vivo = true
    try {
      const hasta = Number(localStorage.getItem(CLAVE_DESCARTADO) ?? 0)
      if (hasta > Date.now()) return
    } catch {
      // Sin almacenamiento: se ofrece igual.
    }
    estadoDeLosAvisos(clave)
      .then((e) => vivo && setVisible(e === 'inactivo'))
      .catch(() => {})
    return () => {
      vivo = false
    }
  }, [clave])

  if (!visible || !clave) return null

  function descartar() {
    try {
      localStorage.setItem(CLAVE_DESCARTADO, String(Date.now() + DIAS_SIN_INSISTIR * 86_400_000))
    } catch {
      // No pasa nada: volverá a salir en la próxima visita.
    }
    setVisible(false)
  }

  async function activar() {
    setOcupado(true)
    setError(null)
    const r = await activarLosAvisos(clave!)
    setOcupado(false)
    if (r.estado === 'activo') setVisible(false)
    else if (r.error) setError(r.error)
    else if (r.estado === 'bloqueado') setVisible(false)
  }

  return (
    <section aria-label="Avisos en el móvil" className="rounded-xl border border-border bg-muted/30 p-4">
      <p className="text-sm font-semibold">Te avisamos cuando conteste</p>
      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
        Una notificación en este móvil cuando alguien te escriba o acepte hablar contigo. Dice quién, nunca lo que ha escrito.
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Button size="sm" onClick={activar} disabled={ocupado} className="gap-1.5">
          {ocupado ? <Loader2 className="size-3.5 animate-spin" /> : <Bell className="size-3.5" />}
          Activar avisos
        </Button>
        <Button size="sm" variant="ghost" onClick={descartar} disabled={ocupado} className="text-muted-foreground">
          Ahora no
        </Button>
      </div>
      <MensajeError pequeno className="mt-2">{error}</MensajeError>
    </section>
  )
}
