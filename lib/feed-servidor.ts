import { createClient } from '@/lib/supabase/server'
import type { PostFeed } from '@/lib/feed'

const SELECT_POST =
  'id, content, created_at, author:author_id(alias), post_hashtags(hashtag:hashtag_id(id, slug, label)), post_reactions(profile_id)'

/**
 * Una página del feed, la misma consulta para la primera carga y para «Ver
 * más». Antes estaban escritas dos veces (en la página y en la acción) y ya
 * no coincidían del todo.
 *
 * - `ocultos`: autores con un bloqueo de por medio, en cualquier sentido.
 * - `tag`: el filtro se resuelve en la base (los posts con esa etiqueta), no
 *   sobre lo ya cargado; así no se limita a los últimos 50.
 */
export async function leerPosts({
  desde,
  cuantos,
  tag,
  ocultos,
}: {
  desde: number
  cuantos: number
  tag: string | null
  ocultos: string[]
}): Promise<PostFeed[]> {
  const supabase = await createClient()
  let q = supabase
    .from('posts')
    .select(SELECT_POST)
    .order('created_at', { ascending: false })
    .range(desde, desde + cuantos - 1)
  if (ocultos.length > 0) q = q.not('author_id', 'in', `(${ocultos.join(',')})`)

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
  return (data ?? []) as unknown as PostFeed[]
}
