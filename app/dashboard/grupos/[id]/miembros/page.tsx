import { notFound, redirect } from 'next/navigation'
import { createClient, getUser } from '@/lib/supabase/server'
import { MarcoChat } from '@/components/chat/marco-chat'
import { CabeceraGrupo } from '@/components/cabecera-grupo'
import { Pagina, TituloSeccion } from '@/components/pagina'
import { cargarGrupo } from '@/lib/grupos-servidor'
import { URL_SITIO } from '@/lib/sitio'
import { AjustesGrupo, EnlaceInvitacion, Expulsar, ResponderSolicitud, SalirDelGrupo } from './miembros-cliente'
import { accesoDe } from '@/lib/grupos'
import { fecha } from '@/lib/fechas'
import type { Metadata } from 'next'
import { Etiqueta } from '@/components/etiqueta'

export const metadata: Metadata = { title: 'Miembros del grupo' }

/**
 * Quién está en el grupo (por alias). La asociación y su equipo ven además el enlace de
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
  const [{ data: filas }, codigo, reportes, solicitudes] = await Promise.all([
    supabase
      .from('grupo_miembros')
      .select('profile_id, unido_en, profiles(alias, deleted_at)')
      .eq('grupo_id', id)
      .is('expulsado_en', null)
      .order('unido_en', { ascending: true }),
    grupo.soyDueno ? supabase.rpc('codigo_invitacion_grupo', { p_grupo: id }).then((r) => r.data) : Promise.resolve(null),
    grupo.soyDueno ? supabase.rpc('reportes_de_mi_grupo', { p_grupo: id }).then((r) => r.data ?? []) : Promise.resolve([]),
    grupo.soyDueno ? supabase.rpc('solicitudes_de_grupo', { p_grupo: id }).then((r) => r.data ?? []) : Promise.resolve([]),
  ])

  type FilaMiembro = { profile_id: string; unido_en: string; profiles: { alias: string; deleted_at: string | null } | null }
  const miembros = ((filas ?? []) as unknown as FilaMiembro[]).filter((m) => !m.profiles?.deleted_at)

  return (
    <MarcoChat pantalla={false}>
        <CabeceraGrupo grupoId={id} nombre={grupo.nombre} detalle={grupo.detalle} volver={`/dashboard/grupos/${id}`} activa="miembros" />
        <Pagina>
          {grupo.descripcion && <p className="text-sm leading-relaxed text-muted-foreground">{grupo.descripcion}</p>}

          {grupo.soyDueno && solicitudes.length > 0 && (
            <section>
              <TituloSeccion descripcion="Quien pide entrar ya ha aceptado cómo funciona el grupo. Le escribimos al correo cuando la aceptáis.">
                Piden entrar
              </TituloSeccion>
              <ul className="divide-y divide-border rounded-xl border border-border">
                {solicitudes.map((s) => (
                  <li key={s.profile_id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{s.alias}</p>
                      <p className="text-xs text-muted-foreground">Lo pidió el {fecha(s.creada_en)}</p>
                    </div>
                    <ResponderSolicitud grupoId={id} perfilId={s.profile_id} alias={s.alias} />
                  </li>
                ))}
              </ul>
            </section>
          )}

          {grupo.soyDueno && codigo && (
            <EnlaceInvitacion enlace={`${URL_SITIO}/dashboard/grupos/${id}?invitacion=${codigo}`} acceso={accesoDe(grupo)} />
          )}

          {grupo.soyDueno && reportes.length > 0 && (
            <section>
              <TituloSeccion
                descripcion={
                  <>
                  Puedes ocultar el mensaje desde el chat. También le llegan al equipo de metoo.
                  </>
                }
              >
                Reportes sin resolver
              </TituloSeccion>
              <ul className="space-y-2">
                {reportes.map((r) => (
                  <li key={r.id} className="rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm">
                    <p className="font-medium">{r.reason}</p>
                    {r.description && <p className="mt-0.5 text-muted-foreground">{r.description}</p>}
                    <p className="mt-1 text-xs text-muted-foreground">{fecha(r.created_at)}</p>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section>
            <TituloSeccion>
              {miembros.length} {miembros.length === 1 ? 'persona' : 'personas'}
            </TituloSeccion>
            <ul className="divide-y divide-border rounded-xl border border-border">
              {miembros.map((m) => {
                const esOrg = m.profile_id === grupo.organizacionId
                const delEquipo = grupo.equipo.includes(m.profile_id)
                const soyYo = m.profile_id === user.id
                return (
                  <li key={m.profile_id} className="flex items-center justify-between gap-3 px-4 py-3">
                    <div className="min-w-0">
                      <p className="flex items-center gap-2 truncate text-sm font-medium">
                        {esOrg ? grupo.organizacion : (m.profiles?.alias ?? 'Alguien')}
                        {esOrg && <Etiqueta>Asociación</Etiqueta>}
                        {delEquipo && <Etiqueta>{grupo.organizacion}</Etiqueta>}
                        {soyYo && !esOrg && <span className="text-xs font-normal text-muted-foreground">(tú)</span>}
                      </p>
                      <p className="text-xs text-muted-foreground">Desde el {fecha(m.unido_en)}</p>
                    </div>
                    {grupo.soyDueno && !esOrg && !delEquipo && <Expulsar grupoId={id} perfilId={m.profile_id} alias={m.profiles?.alias ?? 'esta persona'} />}
                  </li>
                )
              })}
            </ul>
          </section>

          {grupo.soyDueno && (
            <section>
              <TituloSeccion>Cómo se entra</TituloSeccion>
              <AjustesGrupo grupoId={id} acceso={accesoDe(grupo)} bienvenida={grupo.bienvenida ?? ''} />
            </section>
          )}

          {!grupo.soyDueno && <SalirDelGrupo grupoId={id} />}
        </Pagina>
    </MarcoChat>
  )
}
