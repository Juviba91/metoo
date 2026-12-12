import Link from 'next/link'
import { redirect } from 'next/navigation'
import { Plus, Users } from 'lucide-react'
import { createClient, getUser } from '@/lib/supabase/server'
import { Pagina, CabeceraPagina, Volver, TituloSeccion } from '@/components/pagina'
import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { repartirGrupos, type GrupoVisible } from '@/lib/grupos'
import { TarjetaGrupo } from '@/components/tarjeta-grupo'
import type { Metadata } from 'next'
import { EstadoVacio } from '@/components/estado-vacio'
import { MarcoApp } from '@/components/marco-app'
import { precargarBarra } from '@/lib/barra'
import { misAsociaciones } from '@/lib/asociaciones-servidor'
import { InsigniaEnPerfil, SalirDelEquipo } from '@/components/equipo-asociacion'

export const metadata: Metadata = { title: 'Grupos' }

/**
 * Los grupos que puedes ver: los tuyos, los de tus temas y el resto de los
 * abiertos. Los de invitación solo salen si ya estás dentro. Una organización
 * ve aquí también el botón para crear uno.
 */
export default async function GruposPage() {
  const user = await getUser()
  if (!user) redirect('/auth/login')
  precargarBarra()

  const supabase = await createClient()
  const [{ data: grupos }, { data: perfil }, asociaciones] = await Promise.all([
    supabase.rpc('grupos_visibles'),
    supabase.from('profiles').select('id, profile_hashtags(hashtag_id)').eq('id', user.id).maybeSingle(),
    misAsociaciones(user.id),
  ])
  if (!perfil) redirect('/onboarding')

  const misTemas = new Set(((perfil.profile_hashtags ?? []) as { hashtag_id: string }[]).map((t) => t.hashtag_id))
  const { mios, deMisTemas, otros } = repartirGrupos((grupos ?? []) as GrupoVisible[], misTemas)
  const nada = mios.length + deMisTemas.length + otros.length === 0

  return (
    <MarcoApp>
      <Pagina ancho="ancho">
        <Volver href="/dashboard/chats">Chats</Volver>

        <CabeceraPagina titulo="Grupos">
          Grupos de un tema, llevados por una asociación. Dentro habláis entre todos y compartís material.
        </CabeceraPagina>

        {asociaciones.paraCrear.length > 0 && (
          <Link href="/dashboard/grupos/nuevo" className={cn(buttonVariants(), 'gap-2')}>
            <Plus className="size-4" /> Crear un grupo
          </Link>
        )}

        {asociaciones.equipo.length > 0 && (
          <section className="rounded-xl border border-border p-4 text-sm">
            {asociaciones.equipo.map((a) => (
              <div key={a.id} className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p>
                    Formas parte del equipo de <strong className="font-semibold">{a.nombre}</strong>: llevas sus grupos.
                  </p>
                  <SalirDelEquipo organizacionId={a.id} nombre={a.nombre} />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
                  <InsigniaEnPerfil organizacionId={a.id} nombre={a.nombre} activa={a.enPerfil} />
                  <Link href={`/dashboard/asociacion/informe?asociacion=${a.id}`} className="text-sm text-muted-foreground underline hover:text-foreground">
                    Informe de actividad
                  </Link>
                </div>
              </div>
            ))}
          </section>
        )}

        {nada && (
          <EstadoVacio icono={<Users />}>
            <p>Todavía no hay grupos abiertos.</p>
            <p>Si una asociación te ha pasado un enlace de invitación, ábrelo para entrar.</p>
          </EstadoVacio>
        )}

        <ListaGrupos titulo="Tus grupos" grupos={mios} />
        <ListaGrupos titulo="De tus temas" grupos={deMisTemas} />
        <ListaGrupos titulo={deMisTemas.length || mios.length ? 'Otros grupos' : 'Grupos abiertos'} grupos={otros} />

        <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
          <Link href="/dashboard/encuentros" prefetch className="underline hover:text-foreground">
            Encuentros que vienen
          </Link>
          <Link href="/asociaciones" prefetch className="underline hover:text-foreground">
            Las asociaciones que llevan grupos
          </Link>
        </p>
      </Pagina>
    </MarcoApp>
  )
}

function ListaGrupos({ titulo, grupos }: { titulo: string; grupos: GrupoVisible[] }) {
  if (grupos.length === 0) return null
  return (
    <section>
      <TituloSeccion>{titulo}</TituloSeccion>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {grupos.map((g) => (
          <TarjetaGrupo key={g.id} grupo={g} />
        ))}
      </div>
    </section>
  )
}
