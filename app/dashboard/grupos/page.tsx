import Link from 'next/link'
import { redirect } from 'next/navigation'
import { Plus, Users } from 'lucide-react'
import { createClient, getUser } from '@/lib/supabase/server'
import { contarSolicitudesPendientes } from '@/app/safety/actions'
import { SiteHeader } from '@/components/site-header'
import { SiteFooter } from '@/components/site-footer'
import { BottomNav } from '@/components/bottom-nav'
import { Pagina, CabeceraPagina, Volver } from '@/components/pagina'
import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { repartirGrupos, type GrupoVisible } from '@/lib/grupos'
import { TarjetaGrupo } from '@/components/tarjeta-grupo'
import type { Metadata } from 'next'

export const metadata: Metadata = { title: 'Grupos' }

/**
 * Los grupos que puedes ver: los tuyos, los de tus temas y el resto de los
 * abiertos. Los de invitación solo salen si ya estás dentro. Una organización
 * ve aquí también el botón para crear uno.
 */
export default async function GruposPage() {
  const user = await getUser()
  if (!user) redirect('/auth/login')

  const supabase = await createClient()
  const [{ data: grupos }, { data: perfil }, { data: org }, { data: unread }, pendingCount] = await Promise.all([
    supabase.rpc('grupos_visibles'),
    supabase.from('profiles').select('id, profile_hashtags(hashtag_id)').eq('id', user.id).maybeSingle(),
    supabase.from('organizaciones').select('nombre').eq('profile_id', user.id).maybeSingle(),
    supabase.rpc('get_unread_count', { user_uuid: user.id }),
    contarSolicitudesPendientes(),
  ])
  if (!perfil) redirect('/onboarding')

  const misTemas = new Set(((perfil.profile_hashtags ?? []) as { hashtag_id: string }[]).map((t) => t.hashtag_id))
  const { mios, deMisTemas, otros } = repartirGrupos((grupos ?? []) as GrupoVisible[], misTemas)
  const nada = mios.length + deMisTemas.length + otros.length === 0

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <SiteHeader />

      <Pagina ancho="ancho">
        <Volver href="/dashboard/chats">Chats</Volver>

        <CabeceraPagina titulo="Grupos">
          Grupos de un tema, llevados por una asociación. Dentro habláis entre todos y compartís material.
        </CabeceraPagina>

        {org && (
          <Link href="/dashboard/grupos/nuevo" className={cn(buttonVariants(), 'gap-2')}>
            <Plus className="size-4" /> Crear un grupo
          </Link>
        )}

        {nada && (
          <div className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
            <Users className="mx-auto mb-3 size-6" />
            <p>Todavía no hay grupos abiertos.</p>
            <p className="mt-1">Si una asociación te ha pasado un enlace de invitación, ábrelo para entrar.</p>
          </div>
        )}

        <ListaGrupos titulo="Tus grupos" grupos={mios} />
        <ListaGrupos titulo="De tus temas" grupos={deMisTemas} />
        <ListaGrupos titulo={deMisTemas.length || mios.length ? 'Otros grupos' : 'Grupos abiertos'} grupos={otros} />
      </Pagina>

      <SiteFooter className="hidden sm:block" />
      <BottomNav pendingCount={pendingCount} chatUnread={(unread as number) ?? 0} />
    </div>
  )
}

function ListaGrupos({ titulo, grupos }: { titulo: string; grupos: GrupoVisible[] }) {
  if (grupos.length === 0) return null
  return (
    <section>
      <h2 className="mb-3 text-lg font-semibold">{titulo}</h2>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {grupos.map((g) => (
          <TarjetaGrupo key={g.id} grupo={g} />
        ))}
      </div>
    </section>
  )
}
