'use server'

import { asociacionesQueSigo, leerPosts } from '@/lib/feed-servidor'
import { asociacionAprobada } from '@/lib/asociaciones-servidor'
import { avisarSeguidores, enSegundoPlano } from '@/lib/push'
import { POSTS_POR_PAGINA, type PostFeed } from '@/lib/feed'

import { createClient, getUser } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { checkRateLimit, getHiddenUserIds } from '@/app/safety/actions'
import { toSlug, toLabel, hashtagValido } from '@/lib/slug'
import type { ResultadoAccion } from '@/lib/acciones'
import { createAdminClient } from '@/lib/supabase/admin'
import { randomUUID } from 'node:crypto'

/** Cuántas etiquetas distintas se dan de alta como mucho por publicación. */
const MAX_HASHTAGS_POR_POST = 5

/**
 * `imagenUrl`: solo las asociaciones (la sube antes `subirImagenPublicacion`).
 * La base vuelve a comprobar que es de una asociación aprobada y de su carpeta.
 */
export async function createPost(content: string, imagenUrl: string | null = null): Promise<ResultadoAccion> {
  const supabase = await createClient()
  const user = await getUser()
  if (!user) return { error: 'No autenticado' }

  const trimmed = content.trim()
  if (!trimmed || trimmed.length > 500) return { error: 'Contenido inválido' }

  const { allowed } = await checkRateLimit('post_create')
  if (!allowed) return { error: 'Has alcanzado el límite de publicaciones. Intenta más tarde.' }

  const { data: post, error } = await supabase
    .from('posts')
    .insert(imagenUrl ? { author_id: user.id, content: trimmed, imagen_url: imagenUrl } : { author_id: user.id, content: trimmed })
    .select('id')
    .single()

  if (error || !post) return { error: 'Error al publicar' }

  // El catálogo de `hashtags` es común: lo que se cree aquí se le ofrece como
  // sugerencia a todo el mundo al editar su perfil. Sin tope, un solo post de
  // 500 caracteres podía dar de alta más de cien etiquetas, y el límite de 20
  // posts por hora deja margen de sobra para ensuciárselo a los demás.
  const matches = trimmed.match(/#([a-záéíóúüñA-ZÁÉÍÓÚÜÑ0-9_-]+)/g) ?? []
  const etiquetas = new Map<string, string>()

  for (const match of matches) {
    // `#Gemelos_prematuros` se guarda como "Gemelos prematuros": en un post el
    // guion bajo es la única forma de unir dos palabras, pero eso es cómo se
    // escribe, no cómo se lee.
    const label = toLabel(match.slice(1))
    const slug = toSlug(label)

    // Una etiqueta larguísima no la busca nadie y afea las sugerencias. Se
    // descarta aquí, con las mismas reglas que aplica la base: allí saltárselas
    // es una excepción, y un `#` raro no puede tumbar la publicación entera.
    if (!hashtagValido(slug, label)) continue
    if (etiquetas.has(slug)) continue
    if (etiquetas.size >= MAX_HASHTAGS_POR_POST) break
    etiquetas.set(slug, label)
  }

  // A la vez: no dependen entre sí, y una que falle no afecta a las demás.
  await Promise.all(
    [...etiquetas].map(async ([slug, label]) => {
      // Por RPC: la tabla ya no acepta INSERT desde fuera, y la función devuelve
      // la fila tanto si la etiqueta ya existía como si acaba de crearla. Antes
      // esto era un upsert con `ignoreDuplicates` (ON CONFLICT DO NOTHING, que
      // NO devuelve la fila en conflicto) más una relectura de respaldo.
      const { data: creado } = await supabase.rpc('crear_hashtag', {
        p_slug: slug,
        p_label: label,
      })

      const hashtag = (Array.isArray(creado) ? creado[0] : creado) as { id: string } | null | undefined
      if (!hashtag) return

      const { error: phError } = await supabase
        .from('post_hashtags')
        .upsert(
          { post_id: post.id, hashtag_id: hashtag.id },
          { onConflict: 'post_id,hashtag_id', ignoreDuplicates: true },
        )

      if (phError) {
        console.error('Error creating post_hashtag:', phError)
      }
    }),
  )

  // Si publica una asociación, se avisa al móvil de quien la sigue.
  const org = await asociacionAprobada(user.id)
  if (org) enSegundoPlano(() => avisarSeguidores(org.id, org.nombre))

  revalidatePath('/feed')
  return { success: true }
}

const PUBLICACIONES = 'publicaciones'
const TIPOS_IMAGEN: Record<string, string> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' }
const MAX_IMAGEN = 2 * 1024 * 1024

/**
 * La imagen de una publicación de asociación. La sube el servidor con la clave
 * de servicio y SOLO tras comprobar que es una asociación aprobada (el bucket
 * no tiene políticas de escritura). Las personas no suben imágenes: el
 * anonimato es suyo, y una foto lo rompe enseguida.
 */
export async function subirImagenPublicacion(formData: FormData): Promise<{ url?: string; error?: string }> {
  const user = await getUser()
  if (!user) return { error: 'No autenticado' }
  if (!(await asociacionAprobada(user.id))) return { error: 'Solo las asociaciones pueden añadir imágenes.' }

  const archivo = formData.get('imagen')
  if (!(archivo instanceof File) || archivo.size === 0) return { error: 'Elige una imagen.' }
  const ext = TIPOS_IMAGEN[archivo.type]
  if (!ext) return { error: 'La imagen tiene que ser PNG, JPG o WebP.' }
  if (archivo.size > MAX_IMAGEN) return { error: 'La imagen pesa demasiado (máximo 2 MB).' }

  const admin = createAdminClient()
  const ruta = `${user.id}/${randomUUID()}.${ext}`
  const { error } = await admin.storage
    .from(PUBLICACIONES)
    .upload(ruta, Buffer.from(await archivo.arrayBuffer()), { contentType: archivo.type, upsert: false })
  if (error) {
    console.error('subirImagenPublicacion failed:', error)
    return { error: 'No se pudo subir la imagen.' }
  }
  return { url: admin.storage.from(PUBLICACIONES).getPublicUrl(ruta).data.publicUrl }
}

export async function fetchMorePosts(offset: number, tag: string | null = null, siguiendo = false): Promise<{ posts: PostFeed[] }> {
  const user = await getUser()
  if (!user) return { posts: [] }
  const posts = await leerPosts({
    desde: offset,
    cuantos: POSTS_POR_PAGINA,
    tag,
    ocultos: await getHiddenUserIds(),
    deAutores: siguiendo ? await asociacionesQueSigo(user.id) : null,
  })
  return { posts }
}

export async function toggleReaction(postId: string): Promise<ResultadoAccion> {
  const supabase = await createClient()
  const user = await getUser()
  if (!user) return { error: 'No autenticado' }

  const { data: existing } = await supabase
    .from('post_reactions')
    .select('post_id')
    .eq('post_id', postId)
    .eq('profile_id', user.id)
    .maybeSingle()

  if (existing) {
    const { error: deleteError } = await supabase
      .from('post_reactions')
      .delete()
      .eq('post_id', postId)
      .eq('profile_id', user.id)

    if (deleteError) {
      console.error('Error removing reaction:', deleteError)
      return { error: 'Error al remover reacción' }
    }
  } else {
    const { error: insertError } = await supabase
      .from('post_reactions')
      .insert({ post_id: postId, profile_id: user.id })

    if (insertError) {
      console.error('Error adding reaction:', insertError)
      return { error: 'Error al agregar reacción' }
    }
  }

  revalidatePath('/feed')
  return { success: true }
}
