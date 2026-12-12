import { cache } from 'react'
import { createClient } from '@/lib/supabase/server'
import type { EstadoAsociacion } from '@/lib/asociaciones'

export type MiAsociacion = { id: string; nombre: string; slug: string | null; estado: EstadoAsociacion }

/**
 * Si esta cuenta es la de una asociación, cuál y en qué estado; si no, null.
 * Lo preguntan Inicio (para mandarla a su panel), el alta, la página para
 * asociaciones y todo lo que solo puede hacer una asociación aprobada.
 *
 * Con `cache` porque lo piden varias piezas de la misma pantalla.
 */
export const miAsociacion = cache(async (userId: string): Promise<MiAsociacion | null> => {
  const supabase = await createClient()
  const { data } = await supabase.from('organizaciones').select('profile_id, nombre, slug, estado').eq('profile_id', userId).maybeSingle()
  return data ? { id: data.profile_id, nombre: data.nombre, slug: data.slug, estado: data.estado as EstadoAsociacion } : null
})

/** La asociación de esta cuenta, solo si ya está aprobada: con ella se crean grupos y encuentros. */
export async function asociacionAprobada(userId: string): Promise<MiAsociacion | null> {
  const mia = await miAsociacion(userId)
  return mia?.estado === 'aprobada' ? mia : null
}
