import { cache } from 'react'
import { createClient } from '@/lib/supabase/server'
import type { EstadoAsociacion } from '@/lib/asociaciones'

export type MiAsociacion = { id: string; nombre: string; slug: string | null; estado: EstadoAsociacion }

/**
 * Para quién actúa esta cuenta: su propia asociación (si es la cuenta de una)
 * y las asociaciones de cuyo equipo forma parte. `paraCrear` son las que están
 * aprobadas: con esas se pueden crear grupos.
 *
 * Con `cache` porque lo piden varias piezas de la misma pantalla.
 */
export const misAsociaciones = cache(async (userId: string) => {
  const supabase = await createClient()
  const [{ data: propia }, { data: equipo }] = await Promise.all([
    supabase.from('organizaciones').select('profile_id, nombre, slug, estado').eq('profile_id', userId).maybeSingle(),
    supabase
      .from('organizacion_equipo')
      .select('organizacion_id, organizaciones(nombre, slug, estado)')
      .eq('profile_id', userId),
  ])

  const deEquipo: MiAsociacion[] = ((equipo ?? []) as unknown as {
    organizacion_id: string
    organizaciones: { nombre: string; slug: string | null; estado: EstadoAsociacion } | null
  }[])
    .filter((e) => e.organizaciones)
    .map((e) => ({ id: e.organizacion_id, ...e.organizaciones! }))

  const mia: MiAsociacion | null = propia
    ? { id: propia.profile_id, nombre: propia.nombre, slug: propia.slug, estado: propia.estado as EstadoAsociacion }
    : null

  return {
    propia: mia,
    equipo: deEquipo,
    paraCrear: [...(mia ? [mia] : []), ...deEquipo].filter((a) => a.estado === 'aprobada'),
  }
})
