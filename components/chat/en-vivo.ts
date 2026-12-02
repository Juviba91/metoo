'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

export type Escucha = {
  evento: 'INSERT' | 'UPDATE' | '*'
  tabla: string
  /** Filtro de Realtime, p. ej. `grupo_id=eq.123`. */
  filtro: string
}

/**
 * Un canal de Realtime que se reconecta solo si se corta. Devuelve si está
 * conectado, para que el sondeo de respaldo vaya más o menos deprisa.
 *
 * Realtime respeta las políticas de lectura: cada cual recibe lo que puede ver.
 * Con `nombre` null no se suscribe (p. ej. el admin, que no puede leer en vivo
 * los hilos de los demás).
 */
export function useCanal(nombre: string | null, escuchas: Escucha[], alRecibir: (fila: Record<string, unknown>, evento: string) => void) {
  const [conectado, setConectado] = useState(false)
  // Lo último que se pasó, sin volver a suscribirse en cada render.
  const recibir = useRef(alRecibir)
  useEffect(() => {
    recibir.current = alRecibir
  })
  const clave = JSON.stringify(escuchas)

  useEffect(() => {
    if (!nombre) return
    const supabase = createClient()
    const lista = JSON.parse(clave) as Escucha[]
    let activo = true
    let canal: ReturnType<typeof supabase.channel> | null = null
    let reintento: ReturnType<typeof setTimeout> | null = null

    function suscribir() {
      if (!activo) return
      let c = supabase.channel(nombre!)
      for (const e of lista) {
        c = c.on(
          'postgres_changes' as never,
          { event: e.evento, schema: 'public', table: e.tabla, filter: e.filtro },
          (payload: { new: Record<string, unknown>; eventType: string }) => recibir.current(payload.new, payload.eventType),
        )
      }
      canal = c.subscribe((estado) => {
        if (!activo) return
        setConectado(estado === 'SUBSCRIBED')
        if (estado === 'CHANNEL_ERROR' || estado === 'TIMED_OUT') {
          reintento = setTimeout(() => {
            if (canal) supabase.removeChannel(canal)
            suscribir()
          }, 3000)
        }
      })
    }

    suscribir()
    return () => {
      activo = false
      if (reintento) clearTimeout(reintento)
      if (canal) supabase.removeChannel(canal)
    }
  }, [nombre, clave])

  return conectado
}

const INACTIVIDAD_MAX_MS = 5 * 60_000

/**
 * Respaldo del canal en vivo: vuelve a pedir la página al servidor cada 8 s si
 * no hay conexión en vivo y cada minuto si la hay (un canal puede quedarse
 * «conectado» sin recibir nada). Solo con la pestaña a la vista, y para si
 * nadie toca nada en 5 minutos: una pestaña olvidada no gasta servidor.
 */
export function useSondeo(enVivo: boolean) {
  const router = useRouter()
  const ultimaActividad = useRef(0)

  useEffect(() => {
    const cada = enVivo ? 60_000 : 8000
    ultimaActividad.current = Date.now()
    const tocar = () => {
      ultimaActividad.current = Date.now()
    }
    const alVolver = () => {
      if (document.visibilityState === 'visible') tocar()
    }
    window.addEventListener('pointerdown', tocar)
    window.addEventListener('keydown', tocar)
    document.addEventListener('visibilitychange', alVolver)
    const id = setInterval(() => {
      if (document.visibilityState === 'visible' && Date.now() - ultimaActividad.current < INACTIVIDAD_MAX_MS) {
        router.refresh()
      }
    }, cada)
    return () => {
      clearInterval(id)
      window.removeEventListener('pointerdown', tocar)
      window.removeEventListener('keydown', tocar)
      document.removeEventListener('visibilitychange', alVolver)
    }
  }, [router, enVivo])
}
