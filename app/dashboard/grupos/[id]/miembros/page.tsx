import { notFound, redirect } from 'next/navigation'
import { createClient, getUser } from '@/lib/supabase/server'
import { SiteHeader } from '@/components/site-header'
import { CabeceraGrupo } from '@/components/cabecera-grupo'
import { Pagina } from '@/components/pagina'
import { cargarGrupo } from '@/lib/grupos-servidor'
import { URL_SITIO } from '@/lib/sitio'
import { EnlaceInvitacion, Expulsar, SalirDelGrupo } from './miembros-cliente'
import type { Metadata } from 'next'

export const metadata: Metadata = { title: 'Miembros del grupo' }

const FECHA = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Europe/Madrid' })

/**
 * Quién está en el grupo (por alias). La organización ve además el enlace de
 * invitación, los reportes sin resolver y puede sacar a alguien. El resto
 * puede salir cuando quiera.
 */
export default async function MiembrosPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const user = await getUser()
  if (!user) redirect('/auth/login')

  const { dentro, grupo } = await cargarGrupo(id, user.id)
  if (!grupo) notFound()
  if (!dentro) redirect(`/dashboard/grupos/${id}`)

  const supabase = await createClient()
  const [{ data: filas }, codigo, reportes] = await Promise.all([
    supabase
      .from('grupo_miembros')
      .select('profile_id, unido_en, profiles(alias, deleted_at)')
      .eq('grupo_id', id)
      .is('expulsado_en', null)
      .order('unido_en', { ascending: true }),
    grupo.soyDueno ? supabase.rpc('codigo_invitacion_grupo', { p_grupo: id }).then((r) => r.data) : Promise.resolve(null),
    grupo.soyDueno ? supabase.rpc('reportes_de_mi_grupo', { p_grupo: id }).then((r) => r.data ?? []) : Promise.resolve([]),
  ])

  const miembros = ((filas ?? []) as any[]).filter((m) => !m.profiles?.deleted_at)

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <SiteHeader />
      <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col md:border-x md:border-border/60">
        <CabeceraGrupo grupoId={id} nombre={grupo.nombre} detalle={grupo.detalle} volver={`/dashboard/grupos/${id}`} activa="miembros" />
        <Pagina>
          {grupo.descripcion && <p className="text-sm leading-relaxed text-muted-foreground">{grupo.descripcion}</p>}

          {grupo.soyDueno && codigo && (
            <EnlaceInvitacion enlace={`${URL_SITIO}/dashboard/grupos/${id}?invitacion=${codigo}`} abierto={grupo.abierto} />
          )}

          {grupo.soyDueno && reportes.length > 0 && (
            <section>
              <h2 className="mb-1 text-lg font-semibold">Reportes sin resolver</h2>
              <p className="mb-3 text-xs text-muted-foreground">
                Puedes ocultar el mensaje desde el chat. También le llegan al equipo de metoo.
              </p>
              <ul className="space-y-2">
                {reportes.map((r) => (
                  <li key={r.id} className="rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm">
                    <p className="font-medium">{r.reason}</p>
                    {r.description && <p className="mt-0.5 text-muted-foreground">{r.description}</p>}
                    <p className="mt-1 text-xs text-muted-foreground">{FECHA.format(new Date(r.created_at))}</p>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section>
            <h2 className="mb-3 text-lg font-semibold">
              {miembros.length} {miembros.length === 1 ? 'persona' : 'personas'}
            </h2>
            <ul className="divide-y divide-border rounded-xl border border-border">
              {miembros.map((m) => {
                const esOrg = m.profile_id === grupo.organizacionId
                const soyYo = m.profile_id === user.id
                return (
                  <li key={m.profile_id} className="flex items-center justify-between gap-3 px-4 py-3">
                    <div className="min-w-0">
                      <p className="flex items-center gap-2 truncate text-sm font-medium">
                        {esOrg ? grupo.organizacion : (m.profiles?.alias ?? 'Alguien')}
                        {esOrg && (
                          <span className="rounded-full bg-primary px-1.5 py-px text-[10px] font-medium text-primary-foreground">
                            Organización
                          </span>
                        )}
                        {soyYo && !esOrg && <span className="text-xs font-normal text-muted-foreground">(tú)</span>}
                      </p>
                      <p className="text-xs text-muted-foreground">Desde el {FECHA.format(new Date(m.unido_en))}</p>
                    </div>
                    {grupo.soyDueno && !esOrg && <Expulsar grupoId={id} perfilId={m.profile_id} alias={m.profiles?.alias ?? 'esta persona'} />}
                  </li>
                )
              })}
            </ul>
          </section>

          {!grupo.soyDueno && <SalirDelGrupo grupoId={id} />}
        </Pagina>
      </div>
    </div>
  )
}
