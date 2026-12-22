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
import { asociacionAprobada } from '@/lib/asociaciones-servidor'
import { asociacionesPublicas } from '@/lib/asociaciones-publicas'
import { proximosEncuentrosDeTemas } from '@/lib/derivacion'
import { ProximosEncuentros } from '@/components/inicio-asociaciones'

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
  const [{ data: profile }, hiddenIds, org, asociaciones] = await Promise.all([
    supabase.from('profiles').select('id, alias, role, profile_hashtags(hashtags(slug))').eq('id', user.id).single(),
    // Los posts de usuarios bloqueados (en cualquier sentido) no se muestran
    getHiddenUserIds(),
    asociacionAprobada(user.id),
    // Para «Próximos encuentros de tu tema»: la misma vista pública que Inicio.
    asociacionesPublicas(),
  ])
  if (!profile) redirect('/onboarding')

  const { tag: activeTag, siguiendo: siguiendoParam } = await searchParams
  // «Siguiendo»: solo lo que publican las asociaciones que sigues.
  const siguiendo = siguiendoParam === '1'
  const sigo = siguiendo ? await asociacionesQueSigo(user.id) : null

  const misTemas = ((profile.profile_hashtags ?? []) as unknown as { hashtags: { slug: string } | null }[])
    .map((t) => t.hashtags?.slug)
    .filter((slug): slug is string => Boolean(slug))
  const encuentros = activeTag ? [] : proximosEncuentrosDeTemas(asociaciones, misTemas, new Date(), 2)

  // Los posts y, si quien mira es una asociación, cuál tiene fijada en su ficha:
  // independientes, a la vez.
  const [posts, fijada] = await Promise.all([
    leerPosts({
      desde: 0,
      cuantos: POSTS_PRIMERA_CARGA,
      tag: activeTag ?? null,
      ocultos: hiddenIds,
      deAutores: sigo,
    }),
    org ? supabase.from('organizaciones').select('publicacion_fijada').eq('profile_id', user.id).maybeSingle() : null,
  ])
  const fijadaId = fijada?.data?.publicacion_fijada ?? null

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

        <ProximosEncuentros encuentros={encuentros} />

        <PostComposer alias={org?.nombre ?? profile.alias} asociacion={Boolean(org)} />
        <PostList
          posts={posts}
          currentUserId={user.id}
          activeTag={activeTag ?? null}
          siguiendo={siguiendo}
          initialLimit={POSTS_PRIMERA_CARGA}
          fijadaId={fijadaId}
        />
      </Pagina>
    </MarcoApp>
  )
}
