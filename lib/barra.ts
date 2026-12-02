import { cache } from 'react'
import { createClient, getUser } from '@/lib/supabase/server'
import { contarSolicitudesPendientes } from '@/app/safety/actions'

/**
 * Los dos globos de la barra de abajo: solicitudes por aceptar (Inicio) y
 * conversaciones con algo sin leer (Chats).
 *
 * Memoizado por petición: lo pide el marco de la app y, antes, cada pantalla
 * por su cuenta (13 copias del mismo par de consultas). Las pantallas llaman a
 * `precargarBarra()` al empezar, para que vaya en paralelo con sus propios
 * datos y no después.
 */
export const contadoresBarra = cache(async () => {
  const user = await getUser()
  if (!user) return { pendientes: 0, noLeidos: 0 }
  const supabase = await createClient()
  const [pendientes, { data }] = await Promise.all([
    contarSolicitudesPendientes(),
    supabase.rpc('get_unread_count', { user_uuid: user.id }),
  ])
  return { pendientes, noLeidos: (data as number) ?? 0 }
})

/** Lanza ya la consulta de los contadores; el marco la recoge al pintar. */
export function precargarBarra() {
  void contadoresBarra()
}
