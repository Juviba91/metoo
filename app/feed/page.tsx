import { createClient, getUser } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { getHiddenUserIds } from '@/app/safety/actions'
import { PostComposer } from './post-composer'
import { PostList } from './post-list'
import Link from 'next/link'
import { X } from 'lucide-react'
import type { Metadata } from 'next'
import { Pagina, CabeceraPagina } from '@/components/pagina'
import { MarcoApp } from '@/components/marco-app'
import { precargarBarra } from '@/lib/barra'
import { asociacionesQueSigo, leerPosts } from '@/lib/feed-servidor'
import { POSTS_PRIMERA_CARGA } from '@/lib/feed'

export const metadata: Metadata = { title: 'Feed' }

export default async function FeedPage({
  searchParams,
}: {
  searchParams: Promise<{ tag?: string; siguiendo?: string }>
}) {
  const supabase = await createClient()

  const user = await getUser()
  if (!user) redirect('/auth/login')
  precargarBarra()

  // El perfil y los bloqueos no dependen entre sí: encadenarlos añadía una
  // ida y vuelta antes de poder empezar a pedir los posts.
  const [{ data: profile }, hiddenIds] = await Promise.all([
    supabase.from('profiles').select('id, alias, role').eq('id', user.id).single(),
    // Los posts de usuarios bloqueados (en cualquier sentido) no se muestran
    getHiddenUserIds(),
  ])
  if (!profile) redirect('/onboarding')

  const { tag: activeTag, siguiendo: siguiendoParam } = await searchParams
  // «Siguiendo»: solo lo que publican las asociaciones que sigues.
  const siguiendo = siguiendoParam === '1'
  const sigo = siguiendo ? await asociacionesQueSigo(user.id) : null

  const posts = await leerPosts({
    desde: 0,
    cuantos: POSTS_PRIMERA_CARGA,
    tag: activeTag ?? null,
    ocultos: hiddenIds,
    deAutores: sigo,
  })

  return (
    <MarcoApp burbuja>
      <Pagina abajo="burbuja" className="space-y-6">
        <CabeceraPagina titulo="Feed de la comunidad">
          Comparte tu experiencia, un pensamiento o un recurso que te haya ayudado. Usa <strong className="text-foreground">#hashtags</strong> para que otros puedan encontrarte.
        </CabeceraPagina>

        <nav aria-label="Qué ver" className="flex gap-2">
          {[
            { href: '/feed', texto: 'Todo', activo: !siguiendo },
            { href: '/feed?siguiendo=1', texto: 'Asociaciones que sigo', activo: siguiendo },
          ].map((t) => (
            <Link
              key={t.href}
              href={t.href}
              aria-current={t.activo ? 'page' : undefined}
              className={`rounded-full border px-3 py-1 text-sm transition-colors ${
                t.activo ? 'border-primary bg-primary text-primary-foreground' : 'border-border hover:bg-muted'
              }`}
            >
              {t.texto}
            </Link>
          ))}
        </nav>

        {siguiendo && sigo?.length === 0 && (
          <p className="rounded-xl border border-dashed border-border px-4 py-3 text-sm text-muted-foreground">
            Aún no sigues a ninguna asociación.{' '}
            <Link href="/asociaciones" className="font-medium text-foreground underline underline-offset-2">
              Encuéntralas aquí
            </Link>{' '}
            y pulsa «Seguir» en su ficha.
          </p>
        )}

        {activeTag && (
          <div className="flex items-center gap-2">
            <span className="text-sm text-muted-foreground">Filtrando por</span>
            <Link
              href="/feed"
              className="flex items-center gap-1 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-sm font-medium text-primary"
            >
              #{activeTag}
              <X className="size-3" />
            </Link>
          </div>
        )}

        <PostComposer alias={profile.alias} />
        <PostList
          posts={posts}
          currentUserId={user.id}
          activeTag={activeTag ?? null}
          siguiendo={siguiendo}
          initialLimit={POSTS_PRIMERA_CARGA}
        />
      </Pagina>
    </MarcoApp>
  )
}
