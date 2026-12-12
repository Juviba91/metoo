import { cache } from 'react'
import { createClient } from '@/lib/supabase/server'
import type { EstadoAsociacion } from '@/lib/asociaciones'

export type MiAsociacion = { id: string; nombre: string; slug: string | null; estado: EstadoAsociacion }

/**
 * Si esta cuenta es la de una asociación, cuál y en qué estado; si no, null.
 * Lo preguntan Inicio (para mandarla a su panel), el alta y la página para
 * asociaciones.
 */
export const miAsociacion = cache(async (userId: string): Promise<MiAsociacion | null> => {
  const supabase = await createClient()
  const { data } = await supabase.from('organizaciones').select('profile_id, nombre, slug, estado').eq('profile_id', userId).maybeSingle()
  return data ? { id: data.profile_id, nombre: data.nombre, slug: data.slug, estado: data.estado as EstadoAsociacion } : null
})

/**
 * Para quién actúa esta cuenta: su propia asociación (si es la cuenta de una)
 * y las asociaciones de cuyo equipo forma parte. `paraCrear` son las que están
 * aprobadas: con esas se pueden crear grupos.
 *
 * Con `cache` porque lo piden varias piezas de la misma pantalla.
 */
export const misAsociaciones = cache(async (userId: string) => {
  const supabase = await createClient()
  const [mia, { data: equipo }] = await Promise.all([
    miAsociacion(userId),
    supabase
      .from('organizacion_equipo')
      .select('organizacion_id, en_perfil, organizaciones(nombre, slug, estado)')
      .eq('profile_id', userId),
  ])

  const deEquipo: (MiAsociacion & { enPerfil: boolean })[] = ((equipo ?? []) as unknown as {
    organizacion_id: string
    en_perfil: boolean
    organizaciones: { nombre: string; slug: string | null; estado: EstadoAsociacion } | null
  }[])
    .filter((e) => e.organizaciones)
    .map((e) => ({ id: e.organizacion_id, enPerfil: e.en_perfil, ...e.organizaciones! }))

  return {
    propia: mia,
    equipo: deEquipo,
    paraCrear: [...(mia ? [mia] : []), ...deEquipo].filter((a) => a.estado === 'aprobada'),
  }
})

export type Insignia = { nombre: string; slug: string | null }

/**
 * Las insignias «Equipo de …» de estas personas, solo las que cada una ha
 * decidido enseñar. Un viaje para toda la lista.
 */
export async function insigniasDe(ids: string[]): Promise<Record<string, Insignia>> {
  if (ids.length === 0) return {}
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('insignias', { p_perfiles: ids })
  if (error) console.error('insignias failed:', error.message)
  const mapa: Record<string, Insignia> = {}
  for (const f of data ?? []) mapa[f.profile_id] ??= { nombre: f.nombre, slug: f.slug }
  return mapa
}
