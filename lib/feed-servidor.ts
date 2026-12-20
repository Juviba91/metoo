import { createClient } from '@/lib/supabase/server'
import type { PostFeed } from '@/lib/feed'

const SELECT_POST =
  'id, content, created_at, imagen_url, author_id, author:author_id(alias), post_hashtags(hashtag:hashtag_id(id, slug, label)), post_reactions(profile_id)'

/**
 * Una página del feed, la misma consulta para la primera carga y para «Ver
 * más». Antes estaban escritas dos veces (en la página y en la acción) y ya
 * no coincidían del todo.
 *
 * - `ocultos`: autores con un bloqueo de por medio, en cualquier sentido.
 * - `tag`: el filtro se resuelve en la base (los posts con esa etiqueta), no
 *   sobre lo ya cargado; así no se limita a los últimos 50.
 * - `deAutores`: solo de estos autores («Siguiendo»: las asociaciones que
 *   sigues). Una lista vacía no trae nada.
 *
 * Los posts de una asociación aprobada llevan `asociacion`, para pintarlos
 * como suyos (logo y enlace a la ficha).
 */
export async function leerPosts({
  desde,
  cuantos,
  tag,
  ocultos,
  deAutores = null,
}: {
  desde: number
  cuantos: number
  tag: string | null
  ocultos: string[]
  deAutores?: string[] | null
}): Promise<PostFeed[]> {
  if (deAutores && deAutores.length === 0) return []
  const supabase = await createClient()
  let q = supabase
    .from('posts')
    .select(SELECT_POST)
    .order('created_at', { ascending: false })
    .range(desde, desde + cuantos - 1)
  if (ocultos.length > 0) q = q.not('author_id', 'in', `(${ocultos.join(',')})`)
  if (deAutores) q = q.in('author_id', deAutores)

  if (tag) {
    const { data: hashtag } = await supabase.from('hashtags').select('id').eq('slug', tag).maybeSingle()
    if (!hashtag) return []
    const { data: conEtiqueta } = await supabase.from('post_hashtags').select('post_id').eq('hashtag_id', hashtag.id)
    if (!conEtiqueta?.length) return []
    q = q.in(
      'id',
      conEtiqueta.map((p) => p.post_id),
    )
  }

  const { data } = await q
  const posts = (data ?? []) as unknown as PostFeed[]

  // ¿Alguno es de una asociación? Una consulta para todos (la RLS solo deja ver
  // las aprobadas a quien no es la propia asociación).
  const autores = [...new Set(posts.map((p) => p.author_id))]
  if (autores.length === 0) return posts
  const { data: orgs } = await supabase
    .from('organizaciones')
    .select('profile_id, slug, nombre, logo_url')
    .in('profile_id', autores)
    .eq('estado', 'aprobada')
  const porId = new Map((orgs ?? []).filter((o) => o.slug).map((o) => [o.profile_id, { slug: o.slug as string, nombre: o.nombre, logo_url: o.logo_url }]))
  return posts.map((p) => ({ ...p, asociacion: porId.get(p.author_id) ?? null }))
}

/** Las asociaciones que sigue esta persona (sus ids), para «Siguiendo». */
export async function asociacionesQueSigo(userId: string): Promise<string[]> {
  const supabase = await createClient()
  const { data } = await supabase.from('asociacion_seguidores').select('organizacion_id').eq('profile_id', userId)
  return (data ?? []).map((f) => f.organizacion_id)
}
