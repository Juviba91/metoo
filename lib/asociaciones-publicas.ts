import { createClient } from '@/lib/supabase/server'
import type { AsociacionPublica } from '@/lib/asociaciones'

const COLUMNAS =
  'slug, nombre, nombre_legal, cif, web, email_contacto, descripcion, verificada_en, temas, grupos, recursos, encuentros, logo_url, provincia, modalidad, seguidores, busca_voluntarios, url_colabora, respuesta, fijada, respuesta_calculada'

/**
 * Las asociaciones aprobadas, por la vista pública (se lee sin sesión). Si la
 * migración aún no está, la vista no existe y sale una lista vacía en vez de
 * romper la página.
 */
export async function asociacionesPublicas(): Promise<AsociacionPublica[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('asociaciones_publicas')
    .select(COLUMNAS)
    .order('nombre')
  if (error) console.error('asociaciones_publicas failed:', error.message)
  return (data ?? []) as unknown as AsociacionPublica[]
}

export async function asociacionPublica(slug: string): Promise<AsociacionPublica | null> {
  const supabase = await createClient()
  const { data } = await supabase
    .from('asociaciones_publicas')
    .select(COLUMNAS)
    .eq('slug', slug)
    .maybeSingle()
  return (data as unknown as AsociacionPublica | null) ?? null
}
