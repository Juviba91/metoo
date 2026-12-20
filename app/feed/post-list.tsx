'use client'

import { useState } from 'react'
import Link from 'next/link'
import { BadgeCheck, Heart, Pin } from 'lucide-react'
import { toggleReaction, fetchMorePosts } from './actions'
import { fijarPublicacion } from '@/app/dashboard/asociacion/actions'
import { trocearEnlaces } from '@/lib/enlaces'
import { LogoAsociacion } from '@/components/logo-asociacion'
import { fusionarPosts, POSTS_POR_PAGINA, type PostFeed } from '@/lib/feed'
import { toSlug } from '@/lib/slug'
import { haceTiempo } from '@/lib/fechas'

type Post = PostFeed

/**
 * Hashtags enlazados al filtro. En las publicaciones de asociaciones, además,
 * los enlaces web son clicables; en las de personas no (spam, y que nadie
 * mande a otra persona fuera de aquí).
 */
function renderContent(content: string, conEnlaces = false) {
  const parts = content.split(/(#[a-záéíóúüñA-ZÁÉÍÓÚÜÑ0-9_-]+)/g)
  return parts.map((part, i) =>
    !part.startsWith('#') && conEnlaces ? (
      <span key={i}>
        {trocearEnlaces(part).map((t, j) =>
          t.href ? (
            <a key={j} href={t.href} target="_blank" rel="noopener noreferrer nofollow ugc" className="break-all text-primary underline">
              {t.texto}
            </a>
          ) : (
            <span key={j}>{t.texto}</span>
          ),
        )}
      </span>
    ) : part.startsWith('#') ? (
      <Link
        key={i}
        href={`/feed?tag=${encodeURIComponent(toSlug(part.slice(1)))}`}
        className="font-medium text-primary hover:underline"
      >
        {part}
      </Link>
    ) : (
      <span key={i}>{part}</span>
    ),
  )
}

export function PostList({
  posts: initialPosts,
  currentUserId,
  activeTag,
  siguiendo = false,
  initialLimit = 50,
  fijadaId = null,
}: {
  posts: Post[]
  currentUserId: string
  activeTag: string | null
  /** «Asociaciones que sigo»: «Ver más» tiene que pedir lo mismo. */
  siguiendo?: boolean
  initialLimit?: number
  /** Si quien mira es una asociación: su publicación fijada en la ficha. */
  fijadaId?: string | null
}) {
  function reactionsOf(list: Post[], base: Record<string, { count: number; mine: boolean }> = {}) {
    const state = { ...base }
    for (const post of list) {
      state[post.id] = {
        count: post.post_reactions.length,
        mine: post.post_reactions.some((r) => r.profile_id === currentUserId),
      }
    }
    return state
  }

  const [posts, setPosts] = useState<Post[]>(initialPosts)
  const [loadingMore, setLoadingMore] = useState(false)
  const [hasMore, setHasMore] = useState(initialPosts.length >= initialLimit)
  const [reactions, setReactions] = useState(() => reactionsOf(initialPosts))

  // Al publicar, `createPost` hace revalidatePath('/feed') y el servidor manda
  // la lista ya actualizada. Pero `posts` es estado: el valor inicial de
  // useState se ignora en los re-renders, así que el post recién creado no
  // aparecía hasta recargar la página entera. Se resincroniza durante el
  // render (mismo patrón que dashboard-matches) en vez de con un efecto.
  //
  // Se fusiona en vez de sustituir: el servidor solo manda la primera página y
  // `toggleReaction` también revalida, así que meter su lista tal cual hacía
  // que dar a un corazón te devolviera al principio del feed. `hasMore` se
  // deja tal y como estaba si hay páginas cargadas, porque entonces la
  // longitud que llega es la de la primera página, no la de lo que se ve.
  const [prevInitial, setPrevInitial] = useState(initialPosts)
  if (prevInitial !== initialPosts) {
    setPrevInitial(initialPosts)
    const fusion = fusionarPosts(initialPosts, posts)
    setPosts(fusion)
    // Solo se refrescan los corazones de los posts que manda el servidor: los
    // de las páginas de más abajo se quedan como estaban, que si no una
    // reacción tuya en uno de ellos se veía volver atrás sola.
    setReactions(reactionsOf(initialPosts, reactions))
    if (fusion.length <= initialPosts.length) setHasMore(initialPosts.length >= initialLimit)
  }

  const [fijada, setFijada] = useState(fijadaId)
  async function fijar(id: string | null) {
    const antes = fijada
    setFijada(id)
    const res = await fijarPublicacion(id)
    if (res.error) setFijada(antes)
  }

  async function handleLoadMore() {
    if (loadingMore) return
    setLoadingMore(true)
    const { posts: more } = await fetchMorePosts(posts.length, activeTag, siguiendo)
    if (more.length < POSTS_POR_PAGINA) setHasMore(false)
    // La paginación va por offset: si alguien publica entre la carga inicial y
    // este "Ver más", todo se desplaza y un post puede repetirse (y con él su
    // key de React). Se descartan los que ya estén en la lista.
    setPosts((prev) => {
      const seen = new Set(prev.map((p) => p.id))
      return [...prev, ...more.filter((p) => !seen.has(p.id))]
    })
    setReactions((prev) => reactionsOf(more as Post[], prev))
    setLoadingMore(false)
  }

  async function handleReaction(postId: string) {
    const current = reactions[postId] ?? { count: 0, mine: false }
    const optimisticUpdate = { count: current.mine ? current.count - 1 : current.count + 1, mine: !current.mine }
    setReactions((prev) => ({
      ...prev,
      [postId]: optimisticUpdate,
    }))
    const result = await toggleReaction(postId)
    if (result.error) {
      setReactions((prev) => ({
        ...prev,
        [postId]: current,
      }))
    }
  }

  if (posts.length === 0) {
    return (
      <p className="py-12 text-center text-sm text-muted-foreground">
        {siguiendo
          ? 'Las asociaciones que sigues todavía no han publicado nada.'
          : activeTag
          ? `No hay publicaciones con #${activeTag} todavía.`
          : 'Todavía no hay publicaciones. ¡Sé el primero en compartir!'}
      </p>
    )
  }

  return (
    <div className="space-y-4">
      {posts.map((post: Post) => {
        const r = reactions[post.id] ?? { count: 0, mine: false }
        const hashtags = post.post_hashtags.flatMap((ph) => (ph.hashtag ? [ph.hashtag] : []))

        return (
          <article key={post.id} className="rounded-xl border border-border p-5">
            <div className="mb-3 flex items-start justify-between gap-3">
              {post.asociacion ? (
                // De una asociación: con su logo y enlace a su ficha, para que se
                // vea que no es una persona de la comunidad.
                <Link href={`/asociaciones/${post.asociacion.slug}`} className="group flex min-w-0 items-center gap-3">
                  <LogoAsociacion nombre={post.asociacion.nombre} url={post.asociacion.logo_url} tamano={44} />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold group-hover:underline">{post.asociacion.nombre}</span>
                    <span className="mt-0.5 inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-[0.7rem] font-medium text-primary">
                      <BadgeCheck className="size-3" /> Asociación
                    </span>
                  </span>
                </Link>
              ) : (
                <span className="text-sm font-semibold">
                  {post.author?.alias ?? 'Anónimo'}
                </span>
              )}
              <span className="shrink-0 text-xs text-muted-foreground">{haceTiempo(post.created_at)}</span>
            </div>

            <p className="whitespace-pre-line break-words text-sm leading-relaxed">{renderContent(post.content, Boolean(post.asociacion))}</p>

            {post.imagen_url && post.asociacion && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={post.imagen_url} alt="" loading="lazy" className="mt-3 max-h-96 w-full rounded-lg border border-border object-cover" />
            )}

            {hashtags.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {hashtags.map((h) => (
                  <Link
                    key={h.id}
                    href={`/feed?tag=${encodeURIComponent(h.slug)}`}
                    className="rounded-full bg-muted px-2.5 py-0.5 text-xs text-muted-foreground transition-colors hover:bg-primary/10 hover:text-primary"
                  >
                    #{h.label}
                  </Link>
                ))}
              </div>
            )}

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <button
                onClick={() => handleReaction(post.id)}
                className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition-colors ${
                  r.mine
                    ? 'border-primary/30 bg-primary/10 text-primary'
                    : 'border-border text-muted-foreground hover:border-primary/30 hover:bg-primary/10 hover:text-primary'
                }`}
              >
                <Heart className={`size-3.5 ${r.mine ? 'fill-current' : ''}`} />
                Dar ánimo
                {r.count > 0 && <span className="font-semibold">{r.count}</span>}
              </button>
              {post.asociacion && post.author_id === currentUserId && (
                <button
                  onClick={() => fijar(fijada === post.id ? null : post.id)}
                  className="flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  <Pin className={`size-3.5 ${fijada === post.id ? 'fill-current' : ''}`} />
                  {fijada === post.id ? 'Fijada en tu ficha' : 'Fijar en tu ficha'}
                </button>
              )}
            </div>
          </article>
        )
      })}

      {hasMore && (
        <button
          onClick={handleLoadMore}
          disabled={loadingMore}
          className="w-full rounded-lg border border-border py-2.5 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-50"
        >
          {loadingMore ? 'Cargando...' : 'Ver más'}
        </button>
      )}
    </div>
  )
}
