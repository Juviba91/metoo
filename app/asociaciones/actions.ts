'use server'

import { revalidatePath } from 'next/cache'
import { createClient, getUser } from '@/lib/supabase/server'
import { miAsociacion } from '@/lib/asociaciones-servidor'
import type { ResultadoAccion } from '@/lib/acciones'

/**
 * Seguir (o dejar de seguir) a una asociación: sus publicaciones salen en
 * «Siguiendo» del Feed y sus avisos llegan al móvil. Con la sesión de la
 * persona: la base solo deja apuntarse a sí misma y a una asociación aprobada.
 * Una asociación no sigue a otras.
 */
export async function seguirAsociacion(slug: string, seguir: boolean): Promise<ResultadoAccion> {
  const user = await getUser()
  if (!user) return { error: 'Entra para seguir a una asociación.' }
  if (await miAsociacion(user.id)) return { error: 'Una asociación no sigue a otras.' }

  const supabase = await createClient()
  const { data: org } = await supabase
    .from('organizaciones')
    .select('profile_id')
    .eq('slug', slug)
    .eq('estado', 'aprobada')
    .maybeSingle()
  if (!org) return { error: 'Esa asociación no existe.' }

  const { error } = seguir
    ? await supabase.from('asociacion_seguidores').upsert(
        { organizacion_id: org.profile_id, profile_id: user.id },
        { onConflict: 'organizacion_id,profile_id', ignoreDuplicates: true },
      )
    : await supabase.from('asociacion_seguidores').delete().eq('organizacion_id', org.profile_id).eq('profile_id', user.id)
  if (error) {
    console.error('seguirAsociacion failed:', error)
    return { error: 'No se pudo guardar. Inténtalo de nuevo.' }
  }

  revalidatePath(`/asociaciones/${slug}`)
  revalidatePath('/feed')
  return { success: true }
}

/**
 * Una visita a la ficha, para las cifras de la asociación. Solo suma un número
 * por día: ni quién ni desde dónde. La llama la propia ficha al abrirse en el
 * navegador (no al precargar ni los buscadores, que no ejecutan esto). La base
 * no cuenta a la propia asociación mirando su ficha.
 */
export async function contarVisita(slug: string): Promise<void> {
  if (typeof slug !== 'string' || slug.length > 120) return
  const supabase = await createClient()
  const { error } = await supabase.rpc('contar_visita_asociacion', { p_slug: slug, p_tipo: 'visita' })
  if (error) console.error('contar_visita_asociacion failed:', error.message)
}
