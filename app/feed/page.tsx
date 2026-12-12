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
import { leerPosts } from '@/lib/feed-servidor'
import { POSTS_PRIMERA_CARGA } from '@/lib/feed'

export const metadata: Metadata = { title: 'Feed' }

export default async function FeedPage({
  searchParams,
}: {
  searchParams: Promise<{ tag?: string }>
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

  const { tag: activeTag } = await searchParams

  const posts = await leerPosts({ desde: 0, cuantos: POSTS_PRIMERA_CARGA, tag: activeTag ?? null, ocultos: hiddenIds })

  return (
    <MarcoApp burbuja>
      <Pagina abajo="burbuja" className="space-y-6">
        <CabeceraPagina titulo="Feed de la comunidad">
          Comparte tu experiencia, un pensamiento o un recurso que te haya ayudado. Usa <strong className="text-foreground">#hashtags</strong> para que otros puedan encontrarte.
        </CabeceraPagina>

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
        <PostList posts={posts} currentUserId={user.id} activeTag={activeTag ?? null} initialLimit={POSTS_PRIMERA_CARGA} />
      </Pagina>
    </MarcoApp>
  )
}
