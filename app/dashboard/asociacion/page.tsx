import Link from 'next/link'
import { redirect } from 'next/navigation'
import type { Metadata } from 'next'
import { ExternalLink, Users } from 'lucide-react'
import { createClient, getUser } from '@/lib/supabase/server'
import { Pagina, CabeceraPagina, TituloSeccion } from '@/components/pagina'
import { MarcoApp } from '@/components/marco-app'
import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { fecha } from '@/lib/fechas'
import type { EstadoAsociacion } from '@/lib/asociaciones'
import { EditarFicha, EnlaceEquipo, QuitarDelEquipo } from './panel'

export const metadata: Metadata = { title: 'Tu asociación' }

/**
 * El panel de la cuenta de una asociación: cómo va el alta, la ficha pública,
 * el equipo y los grupos. Es su Inicio (el de las personas la manda aquí).
 */
export default async function AsociacionPage() {
  const user = await getUser()
  if (!user) redirect('/auth/login')

  const supabase = await createClient()
  const [{ data: org }, { data: temasOrg }, { data: equipo }, { data: temas }, { count: grupos }] = await Promise.all([
    supabase
      .from('organizaciones')
      .select('nombre, nombre_legal, cif, web, email_contacto, descripcion, slug, estado, verificada_en')
      .eq('profile_id', user.id)
      .maybeSingle(),
    supabase.from('organizacion_temas').select('hashtag_id').eq('organizacion_id', user.id),
    supabase.from('organizacion_equipo').select('profile_id, unido_en, profiles(alias)').eq('organizacion_id', user.id).order('unido_en'),
    supabase.from('hashtags').select('id, label').order('label'),
    supabase.from('grupos').select('id', { count: 'exact', head: true }).eq('organizacion_id', user.id).is('archivado_en', null),
  ])

  if (!org) redirect('/dashboard')
  const estado = org.estado as EstadoAsociacion
  const aprobada = estado === 'aprobada'

  return (
    <MarcoApp>
      <Pagina ancho="normal">
        <CabeceraPagina titulo={org.nombre} siempreVisible>
          {org.nombre_legal} · CIF {org.cif ?? '—'}
        </CabeceraPagina>

        <Estado estado={estado} />

        {aprobada && (
          <section>
            <TituloSeccion
              accion={
                <Link href="/dashboard/grupos" prefetch className="text-sm text-muted-foreground underline hover:text-foreground">
                  Ver grupos
                </Link>
              }
            >
              <Users /> Grupos
            </TituloSeccion>
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border p-4 text-sm">
              <p className="flex-1">
                {grupos ? `${grupos} ${grupos === 1 ? 'grupo abierto' : 'grupos abiertos'}.` : 'Todavía no habéis creado ningún grupo.'}
              </p>
              <Link href="/dashboard/grupos/nuevo" className={cn(buttonVariants({ size: 'sm' }))}>
                Crear un grupo
              </Link>
            </div>
          </section>
        )}

        {aprobada && (
          <section>
            <TituloSeccion descripcion="Psicólogas, coordinadores, voluntariado de la entidad: entran con su cuenta de metoo y llevan vuestros grupos con la insignia de la asociación.">
              Equipo
            </TituloSeccion>
            <div className="space-y-3">
              {(equipo ?? []).length > 0 && (
                <ul className="divide-y divide-border rounded-xl border border-border">
                  {((equipo ?? []) as unknown as { profile_id: string; unido_en: string; profiles: { alias: string } | null }[]).map((m) => (
                    <li key={m.profile_id} className="flex items-center justify-between gap-3 p-3 text-sm">
                      <div className="min-w-0">
                        <p className="truncate font-medium">{m.profiles?.alias ?? 'Alguien'}</p>
                        <p className="text-xs text-muted-foreground">Desde el {fecha(m.unido_en)}</p>
                      </div>
                      <QuitarDelEquipo perfilId={m.profile_id} alias={m.profiles?.alias ?? 'esta persona'} />
                    </li>
                  ))}
                </ul>
              )}
              <EnlaceEquipo />
            </div>
          </section>
        )}

        <section>
          <TituloSeccion
            descripcion="Lo que se ve en vuestra página pública. El nombre y el CIF no se cambian desde aquí: escríbenos si hace falta."
            accion={
              aprobada && org.slug ? (
                <Link href={`/asociaciones/${org.slug}`} className="inline-flex items-center gap-1 text-sm text-muted-foreground underline hover:text-foreground">
                  Ver ficha <ExternalLink className="size-3.5" />
                </Link>
              ) : undefined
            }
          >
            Ficha pública
          </TituloSeccion>
          {estado === 'pendiente' || aprobada ? (
            <EditarFicha
              temas={(temas ?? []) as { id: string; label: string }[]}
              inicial={{
                web: org.web ?? '',
                email: org.email_contacto ?? '',
                descripcion: org.descripcion ?? '',
                temas: ((temasOrg ?? []) as { hashtag_id: string }[]).map((t) => t.hashtag_id),
              }}
            />
          ) : (
            <p className="text-sm text-muted-foreground">—</p>
          )}
        </section>
      </Pagina>
    </MarcoApp>
  )
}

function Estado({ estado }: { estado: EstadoAsociacion }) {
  if (estado === 'aprobada') return null
  const textos: Record<Exclude<EstadoAsociacion, 'aprobada'>, { titulo: string; texto: string }> = {
    pendiente: {
      titulo: 'Estamos revisando el alta',
      texto:
        'Comprobamos los datos a mano, normalmente en uno o dos días. Os escribimos a este correo en cuanto esté. Mientras tanto podéis ir completando la ficha.',
    },
    rechazada: {
      titulo: 'El alta no está aprobada',
      texto: 'No hemos podido aprobar esta asociación. Si crees que es un error, escríbenos y lo vemos.',
    },
    baja: { titulo: 'Esta asociación está de baja', texto: 'Ya no tiene ficha ni grupos en metoo.' },
  }
  const t = textos[estado]
  return (
    <div role="status" className="rounded-xl border border-amber-300/60 bg-amber-50/60 p-4 text-sm leading-relaxed dark:border-amber-800/60 dark:bg-amber-950/20">
      <p className="font-semibold">{t.titulo}</p>
      <p className="mt-1 leading-relaxed text-muted-foreground">{t.texto}</p>
    </div>
  )
}
