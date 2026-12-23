import { createAdminClient } from '@/lib/supabase/admin'
import { calcularEmbudo } from '@/lib/embudo'
import { calcularActividad } from '@/lib/actividad'
import { dondeSeQuedan } from '@/lib/alta'
import { hilosDeEquipo, NOMBRE_EQUIPO } from '@/lib/equipo'
import { posiblesParejas, type PerfilPareja } from '@/lib/posibles-parejas'
import { Asociaciones } from './asociaciones'
import { fecha } from '@/lib/fechas'
import { todasLasFilas } from '@/lib/todas-las-filas'
import {
  DeleteUserBtn,
  ResolveReportBtn,
  BorrarComentarioBtn,
  OcultarAportacionBtn,
} from './admin-buttons'
import { StatsGrid } from './stats-grid'
import { UsersSection } from './users-section'
import Link from 'next/link'
import { ChevronDown } from 'lucide-react'
import type { Metadata } from 'next'
import { Pagina, CabeceraPagina, TituloSeccion } from '@/components/pagina'
import { exigirAdmin } from '@/lib/admin'
import { MarcoApp } from '@/components/marco-app'

export const metadata: Metadata = { title: 'Admin' }

export default async function AdminPage() {
  await exigirAdmin()

  const admin = createAdminClient()

  // react-hooks/purity está pensada para componentes de cliente: aquí estamos
  // en un Server Component asíncrono que se ejecuta una vez por petición, así
  // que leer el reloj es correcto.
  // eslint-disable-next-line react-hooks/purity
  const lastHour = new Date(Date.now() - 3600_000).toISOString()

  const [
    { data: profiles },
    { data: usuarios },
    { data: reports },
    { count: connectionCount },
    { count: messageCount },
    { count: blockCount },
    { count: failedEmailCount },
    { count: pendingEmailCount },
    { count: rateLimitCount },
    { data: feedback },
    { data: suggestions },
    { data: aportaciones },
    { data: conexionesEmbudo },
    { data: mensajesEmbudo },
    { data: perfilesEmbudo },
    { data: votos },
    { data: temasVoluntarios },
    { data: pasosAlta },
    { data: mensajesEquipo },
    { data: bloqueos },
    { data: organizaciones },
    { data: gruposOrg },
    { data: suscripcionesPush },
  ] = await Promise.all([
    admin
      .from('profiles')
      .select('id, alias, role, city, is_active, created_at')
      .order('created_at', { ascending: false })
      .limit(500),
    todasLasFilas(async (desde, hasta) => {
      const porPagina = hasta - desde + 1
      const { data, error } = await admin.auth.admin.listUsers({ page: desde / porPagina + 1, perPage: porPagina })
      return { data: data.users, error }
    }),
    admin
      .from('reports')
      .select('id, reporter_id, reported_id, reason, description, resolved, created_at, profiles!reported_id(alias)')
      .order('created_at', { ascending: false })
      .limit(50),
    admin.from('connections').select('id', { count: 'exact', head: true }),
    admin.from('messages').select('id', { count: 'exact', head: true }),
    admin.from('blocks').select('id', { count: 'exact', head: true }),
    admin.from('email_queue').select('id', { count: 'exact', head: true }).eq('status', 'failed'),
    admin.from('email_queue').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
    admin.from('rate_limits').select('id', { count: 'exact', head: true }).gte('window_start', lastHour),
    admin
      .from('feedback')
      .select('id, content, created_at, profiles!profile_id(alias)')
      .order('created_at', { ascending: false })
      .limit(50),
    admin
      .from('hashtag_suggestions')
      .select('id, suggestion, created_at, profiles!profile_id(alias)')
      .order('created_at', { ascending: false })
      .limit(50),
    // Las guías son públicas y las escribe cualquiera con cuenta: es el
    // contenido que más falta hace poder moderar. Se traen también las
    // ocultas, para poder deshacer.
    admin
      .from('guia_respuestas')
      .select(
        'id, contenido, creada_en, oculta, oculta_motivo, hashtags(label, slug), guia_preguntas(enunciado), profiles(alias)',
      )
      .order('creada_en', { ascending: false })
      .limit(100),
    // Para el embudo y los recuentos: enteras, por páginas (ver todasLasFilas).
    todasLasFilas((a, b) => admin.from('connections').select('id, seeker_id, volunteer_id, status, abre_voluntario').order('id').range(a, b)),
    todasLasFilas((a, b) => admin.from('messages').select('connection_id, sender_id').order('id').range(a, b)),
    todasLasFilas((a, b) => admin.from('profiles').select('id, role, is_active, deleted_at').order('id').range(a, b)),
    todasLasFilas((a, b) => admin.from('guia_votos').select('util, hashtags(slug)').order('id').range(a, b)),
    // Los temas de cada cuenta con su papel EN ESE TEMA: se enseñan junto a
    // cada usuario («acompaña en…», «busca apoyo en…»).
    todasLasFilas((a, b) => admin.from('profile_hashtags').select('profile_id, role, hashtags(label)').order('profile_id').order('hashtag_id').range(a, b)),
    // Solo tiene filas de quien aún no tiene perfil (migración 20261104). Si no
    // está migrada, `data` es null y todo cae en «sin dato».
    todasLasFilas((a, b) => admin.from('alta_pasos').select('user_id, paso').order('user_id').range(a, b)),
    // Para saber a cuántas personas les debes respuesta en el chat del equipo.
    todasLasFilas((a, b) =>
      admin
        .from('mensajes_equipo')
        .select('usuario_id, del_equipo, contenido, creado_en')
        .order('creado_en', { ascending: false })
        .order('id', { ascending: false })
        .range(a, b),
    ),
    // Para no proponer como pareja a dos personas con un bloqueo entre medias.
    todasLasFilas((a, b) => admin.from('blocks').select('blocker_id, blocked_id').order('id').range(a, b)),
    // Sin la migración de grupos, `data` es null y la sección sale vacía.
    admin
      .from('organizaciones')
      .select('profile_id, nombre, nombre_legal, cif, web, email_contacto, descripcion, slug, estado, solicitada_en, organizacion_temas(hashtags(label))')
      .order('solicitada_en', { ascending: false }),
    admin.from('grupos').select('organizacion_id').is('archivado_en', null),
    // Quién puede recibir avisos en el móvil (una fila por dispositivo).
    todasLasFilas((a, b) => admin.from('push_suscripciones').select('profile_id').order('id').range(a, b)),
  ])

  // «¿Te ha servido?» por guía, con la misma clave que los grupos de abajo.
  const votosPorGuia = ((votos ?? []) as any[]).reduce<Record<string, { si: number; no: number }>>((acc, v) => {
    const clave = v.hashtags?.slug ?? '?'
    acc[clave] ??= { si: 0, no: 0 }
    if (v.util) acc[clave].si++
    else acc[clave].no++
    return acc
  }, {})

  const emailMap = Object.fromEntries(
    (usuarios ?? []).map((u) => [u.id, u.email ?? '—']),
  )
  const confirmedMap = Object.fromEntries(
    (usuarios ?? []).map((u) => [u.id, !!u.email_confirmed_at]),
  )

  const embudo = calcularEmbudo({
    usuarios: (usuarios ?? []).map((u) => ({
      id: u.id,
      email: u.email ?? null,
      email_confirmed_at: u.email_confirmed_at ?? null,
    })),
    perfiles: (perfilesEmbudo ?? []) as { id: string; deleted_at: string | null }[],
    conexiones: (conexionesEmbudo ?? []) as { id: string; seeker_id: string; volunteer_id: string }[],
    mensajes: (mensajesEmbudo ?? []) as { connection_id: string; sender_id: string }[],
  })
  const tope = Math.max(1, embudo[0]?.personas ?? 1)
  const actividad = calcularActividad({
    usuarios: (usuarios ?? []).map((u) => ({ id: u.id, email: u.email ?? null, created_at: u.created_at, last_sign_in_at: u.last_sign_in_at })),
    perfiles: ((perfilesEmbudo ?? []) as { id: string; role: string; is_active: boolean; deleted_at: string | null }[]),
    conexiones: (conexionesEmbudo ?? []) as { seeker_id: string; volunteer_id: string; status: string; abre_voluntario: boolean | null }[],
    suscripciones: (suscripcionesPush ?? []) as { profile_id: string }[],
  })

  const seQuedan = dondeSeQuedan(
    (usuarios ?? []).map((u) => ({ id: u.id, email: u.email ?? null })),
    new Set(((perfilesEmbudo ?? []) as { id: string }[]).map((p) => p.id)),
    (pasosAlta ?? []) as { user_id: string; paso: number }[],
  )
  const equipoEsperando = hilosDeEquipo(
    ((profiles ?? []) as any[]).map((p) => ({ id: p.id, alias: p.alias, role: p.role, city: p.city })),
    (mensajesEquipo ?? []) as { usuario_id: string; del_equipo: boolean; contenido: string; creado_en: string }[],
  ).filter((h) => h.esperando).length
  const sinTerminar = seQuedan.reduce((n, p) => n + p.personas, 0)

  // Quien busca apoyo y quien acompaña en el mismo tema, sin conversación aún.
  const bajas = new Map(((perfilesEmbudo ?? []) as { id: string; deleted_at: string | null }[]).map((p) => [p.id, p.deleted_at]))
  const parejas = posiblesParejas({
    perfiles: ((profiles ?? []) as any[]).map(
      (p): PerfilPareja => ({ id: p.id, alias: p.alias, role: p.role, is_active: p.is_active, deleted_at: bajas.get(p.id) ?? null }),
    ),
    temas: ((temasVoluntarios ?? []) as any[]).map((t) => ({ profile_id: t.profile_id, role: t.role, tema: t.hashtags?.label ?? null })),
    conexiones: (conexionesEmbudo ?? []) as { seeker_id: string; volunteer_id: string }[],
    bloqueos: (bloqueos ?? []) as { blocker_id: string; blocked_id: string }[],
    esPrueba: (id) => (emailMap[id] ?? '').endsWith('@test.local'),
  })

  // Por cuenta: en qué temas acompaña y en cuáles busca apoyo.
  const temasDe = ((temasVoluntarios ?? []) as any[]).reduce<
    Record<string, { acompana: string[]; busca: string[] }>
  >((acc, f) => {
    const label = f.hashtags?.label
    if (!label) return acc
    acc[f.profile_id] ??= { acompana: [], busca: [] }
    ;(f.role === 'volunteer' ? acc[f.profile_id].acompana : acc[f.profile_id].busca).push(label)
    return acc
  }, {})

  // De la tabla entera, no de `profiles`: esa lista solo lleva las 500 últimas.
  const totalUsers = perfilesEmbudo?.length ?? 0
  const volunteers = perfilesEmbudo?.filter((p) => p.role === 'volunteer').length ?? 0
  const seekers = perfilesEmbudo?.filter((p) => p.role === 'seeker').length ?? 0
  const pendingReports = reports?.filter((r) => !r.resolved).length ?? 0

  // Una lista plana de cien aportaciones no se puede repasar: se agrupan por
  // guía, que es como se leen en la web, y cada grupo se abre cuando toca.
  const gruposGuias = Object.values(
    (aportaciones ?? []).reduce<
      Record<string, { clave: string; tema: string; href: string | null; ocultas: number; aportaciones: any[] }>
    >((acc, a: any) => {
      const clave = a.hashtags?.slug ?? '?'
      acc[clave] ??= {
        clave,
        tema: a.hashtags?.label ?? '—',
        href: a.hashtags?.slug ? `/guias/${clave}` : null,
        ocultas: 0,
        aportaciones: [],
      }
      acc[clave].aportaciones.push(a)
      if (a.oculta) acc[clave].ocultas++
      return acc
    }, {}),
  )

  return (
    <MarcoApp barra={false}>

      <Pagina ancho="completo" abajo="nada" className="space-y-10">
        <CabeceraPagina titulo="Admin" />

        {/* Tu chat con cada persona de metoo. */}
        <section>
          <TituloSeccion>Chats admin</TituloSeccion>
          <Link
            href="/admin/mensajes"
            className="flex items-center justify-between gap-3 rounded-xl border border-border p-4 transition-colors hover:bg-muted/40"
          >
            <div>
              <p className="font-semibold">{NOMBRE_EQUIPO}</p>
              <p className="text-sm text-muted-foreground">Dar la bienvenida y orientar a cada persona.</p>
            </div>
            {equipoEsperando > 0 && (
              <span className="shrink-0 rounded-full bg-primary px-2.5 py-0.5 text-sm text-primary-foreground">
                {equipoEsperando}
              </span>
            )}
          </Link>
        </section>

        {/* Gente que se podría ayudar y aún no se ha escrito. El empujón se le da
            a quien busca, que es quien suele dar el primer paso. */}
        <section>
          <TituloSeccion
            descripcion={
              <>
              Busca apoyo y acompaña en el mismo tema, sin conversación entre ellos. Pulsa un alias para escribirle
              desde el equipo.
              </>
            }
          >
            Posibles parejas
          </TituloSeccion>
          {parejas.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground">
              Ahora mismo no hay ninguna: todas las que podían hablar ya lo han hecho.
            </p>
          ) : (
            <ul className="space-y-2">
              {parejas.map((pr) => (
                <li
                  key={`${pr.tema}-${pr.busca.id}-${pr.acompana.id}`}
                  className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-xl border border-border p-4 text-sm"
                >
                  <span className="font-medium">#{pr.tema}</span>
                  <span className="flex flex-wrap items-center gap-x-2">
                    <Link href={`/admin/mensajes/${pr.busca.id}`} className="underline underline-offset-2 hover:text-primary">
                      {pr.busca.alias}
                    </Link>
                    <span className="text-xs text-muted-foreground">busca apoyo</span>
                    <span aria-hidden className="text-muted-foreground">·</span>
                    <Link href={`/admin/mensajes/${pr.acompana.id}`} className="underline underline-offset-2 hover:text-primary">
                      {pr.acompana.alias}
                    </Link>
                    <span className="text-xs text-muted-foreground">
                      acompaña{pr.acompana.disponible ? '' : ' (no disponible ahora)'}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Quién puede crear grupos. Se marca a mano: nadie se hace pasar por
            una asociación. */}
        <section>
          <TituloSeccion descripcion="Se dan de alta solas en /asociaciones/alta. Las pendientes no pueden crear nada hasta que las apruebes; al aprobar o rechazar les llega un correo.">
            Asociaciones
          </TituloSeccion>
          <Asociaciones
            asociaciones={((organizaciones ?? []) as any[]).map((o) => ({
              id: o.profile_id,
              nombre: o.nombre,
              nombreLegal: o.nombre_legal,
              cif: o.cif,
              web: o.web,
              email: o.email_contacto,
              descripcion: o.descripcion,
              slug: o.slug,
              estado: o.estado,
              solicitadaEn: o.solicitada_en,
              temas: ((o.organizacion_temas ?? []) as any[]).map((t) => t.hashtags?.label).filter(Boolean),
              grupos: ((gruposOrg ?? []) as { organizacion_id: string }[]).filter((g) => g.organizacion_id === o.profile_id).length,
            }))}
          />
        </section>

        {/* El embudo, arriba de todo: es la pregunta de cada día. */}
        <section>
          <TituloSeccion
            descripcion={
              <>
              Personas reales (sin cuentas @test.local), desde el principio.
              </>
            }
          >
            Embudo
          </TituloSeccion>
          <ol className="space-y-2">
            {embudo.map((p, i) => {
              const anterior = i > 0 ? embudo[i - 1].personas : null
              return (
                <li key={p.paso} className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1 sm:grid-cols-[16rem_1fr_auto]">
                  <span className="col-start-1 row-start-1 text-sm">{p.paso}</span>
                  <div className="col-span-2 row-start-2 h-2.5 overflow-hidden rounded-full bg-muted sm:col-span-1 sm:col-start-2 sm:row-start-1">
                    <div className="h-full rounded-full bg-primary" style={{ width: `${(p.personas / tope) * 100}%` }} />
                  </div>
                  <span className="col-start-2 row-start-1 whitespace-nowrap text-right text-sm tabular-nums sm:col-start-3">
                    {p.personas}
                    {anterior ? (
                      <span className="ml-1.5 text-xs text-muted-foreground">
                        ({Math.round((p.personas / anterior) * 100)} %)
                      </span>
                    ) : null}
                  </span>
                </li>
              )
            })}
          </ol>

          <div className="mt-6">
            <h3 className="mb-1 text-sm font-semibold">Actividad reciente</h3>
            <p className="mb-3 text-xs text-muted-foreground">
              El embudo cuenta desde el principio; esto dice si la gente vuelve.
            </p>
            <ul className="space-y-1 text-sm">
              {actividad.map((l) => (
                <li key={l.etiqueta} className="flex justify-between gap-3">
                  <span className="text-muted-foreground">{l.etiqueta}</span>
                  <span className="tabular-nums">
                    {l.personas}
                    {l.de !== undefined && <span className="ml-1.5 text-xs text-muted-foreground">de {l.de}</span>}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          {sinTerminar > 0 && (
            <div className="mt-6">
              <h3 className="mb-1 text-sm font-semibold">Dónde se quedan en el alta</h3>
              <p className="mb-3 text-xs text-muted-foreground">
                Cuentas con el correo dado y sin perfil: el último paso al que llegaron.
              </p>
              <ul className="space-y-1 text-sm">
                {seQuedan
                  .filter((p) => p.personas > 0)
                  .map((p) => (
                    <li key={p.paso} className="flex justify-between gap-3">
                      <span className="text-muted-foreground">{p.paso}</span>
                      <span className="tabular-nums">{p.personas}</span>
                    </li>
                  ))}
              </ul>
            </div>
          )}
        </section>

        {/* Reports */}
        {pendingReports > 0 && (
          <section>
            <TituloSeccion>
              Reportes pendientes
              <span className="rounded-full bg-destructive px-2 py-0.5 text-xs text-white">
                {pendingReports}
              </span>
            </TituloSeccion>
            <div className="space-y-3">
              {reports
                ?.filter((r) => !r.resolved)
                .map((r) => (
                  <div key={r.id} className="rounded-xl border border-border p-4">
                    <div className="flex items-start justify-between gap-4">
                      <div className="space-y-1 text-sm">
                        <p>
                          <span className="font-medium">Reportado:</span>{' '}
                          {(r.profiles as { alias?: string } | null)?.alias ?? r.reported_id}
                        </p>
                        <p><span className="font-medium">Razón:</span> {r.reason}</p>
                        {r.description && (
                          <p className="text-muted-foreground">{r.description}</p>
                        )}
                        <p className="text-xs text-muted-foreground">
                          {r.created_at
                            ? fecha(r.created_at)
                            : '—'}
                        </p>
                      </div>
                      <div className="flex shrink-0 flex-col gap-2">
                        <ResolveReportBtn reportId={r.id} />
                        {/* reported_id se pone a NULL si la cuenta ya fue eliminada */}
                        {r.reported_id && (
                          <DeleteUserBtn
                            userId={r.reported_id}
                            alias={(r.profiles as { alias?: string } | null)?.alias ?? 'este usuario'}
                          />
                        )}
                      </div>
                    </div>
                  </div>
                ))}
            </div>
          </section>
        )}

        {/* Guías: lo único público e indexable que escribe cualquiera. Se
            oculta, no se borra: no hay historial, así que un error de
            moderación tiene que poder deshacerse. */}
        {(aportaciones?.length ?? 0) > 0 && (
          <section>
            <TituloSeccion>
              Guías
              <span className="text-sm font-normal text-muted-foreground">
                ({aportaciones?.length})
              </span>
            </TituloSeccion>
            <div className="space-y-2">
              {gruposGuias.map((g) => (
                <details key={g.clave} className="group rounded-xl border border-border">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-4">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{g.tema}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2 text-xs text-muted-foreground">
                      {g.ocultas > 0 && (
                        <span className="rounded-full bg-destructive/10 px-2 py-0.5 text-destructive">
                          {g.ocultas} oculta{g.ocultas === 1 ? '' : 's'}
                        </span>
                      )}
                      {votosPorGuia[g.clave] && (
                        <span title="¿Te ha servido? sí / no">
                          👍 {votosPorGuia[g.clave].si} · 👎 {votosPorGuia[g.clave].no}
                        </span>
                      )}
                      <span>{g.aportaciones.length}</span>
                      <ChevronDown className="size-4 transition-transform group-open:rotate-180" />
                    </div>
                  </summary>

                  <div className="space-y-3 border-t border-border p-4">
                    {g.href && (
                      <Link
                        href={g.href}
                        target="_blank"
                        className="text-xs text-muted-foreground hover:text-foreground hover:underline"
                      >
                        Ver la guía ↗
                      </Link>
                    )}
                    {g.aportaciones.map((a: any) => (
                      <div
                        key={a.id}
                        className={`rounded-lg border p-3 ${
                          a.oculta ? 'border-destructive/30 bg-destructive/5' : 'border-border'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-medium">{a.guia_preguntas?.enunciado}</p>
                            <p className="mt-1 whitespace-pre-wrap break-words text-sm">
                              {a.contenido}
                            </p>
                          </div>
                          <OcultarAportacionBtn id={a.id} oculta={a.oculta} />
                        </div>
                        <p className="mt-2 text-xs text-muted-foreground">
                          {a.profiles?.alias ?? 'cuenta eliminada'} ·{' '}
                          {a.creada_en
                            ? fecha(a.creada_en)
                            : '—'}
                          {a.oculta && (
                            <span className="text-destructive">
                              {' '}· oculta{a.oculta_motivo ? `: ${a.oculta_motivo}` : ''}
                            </span>
                          )}
                        </p>
                      </div>
                    ))}
                  </div>
                </details>
              ))}
            </div>
          </section>
        )}

        {/* Lo que escribe la gente: antes se guardaba y no lo leía nadie */}
        {((feedback?.length ?? 0) > 0 || (suggestions?.length ?? 0) > 0) && (
          <section>
            <TituloSeccion>Lo que nos cuentan</TituloSeccion>
            <div className="space-y-3">
              {(feedback ?? []).map((f: any) => (
                <div key={`f-${f.id}`} className="rounded-xl border border-border p-4">
                  <div className="flex items-start justify-between gap-3">
                    <p className="min-w-0 flex-1 whitespace-pre-wrap break-words text-sm">
                      {f.content}
                    </p>
                    <BorrarComentarioBtn tabla="feedback" id={f.id} />
                  </div>
                  <p className="mt-2 text-xs text-muted-foreground">
                    {(f.profiles as { alias?: string } | null)?.alias ?? 'cuenta eliminada'} ·{' '}
                    {f.created_at
                      ? fecha(f.created_at)
                      : '—'}
                  </p>
                </div>
              ))}
              {(suggestions ?? []).map((s: any) => (
                <div key={`s-${s.id}`} className="rounded-xl border border-border p-4">
                  <div className="flex items-start justify-between gap-3">
                    <p className="min-w-0 flex-1 break-words text-sm">
                      <span className="mr-2 rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                        hashtag
                      </span>
                      {s.suggestion}
                    </p>
                    <BorrarComentarioBtn tabla="hashtag_suggestions" id={s.id} />
                  </div>
                  <p className="mt-2 text-xs text-muted-foreground">
                    {(s.profiles as { alias?: string } | null)?.alias ?? 'cuenta eliminada'} ·{' '}
                    {s.created_at
                      ? fecha(s.created_at)
                      : '—'}
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Primero lo que hay que leer; los números, después: en el móvil había
            que bajar media pantalla de tarjetas antes de llegar a nada. */}
        <StatsGrid
          metricas={[
            { label: 'Usuarios', value: totalUsers },
            { label: 'Voluntarios', value: volunteers },
            { label: 'Buscadores', value: seekers },
            { label: 'Asociaciones', value: organizaciones?.length ?? 0 },
            { label: 'Grupos', value: gruposOrg?.length ?? 0 },
            { label: 'Conexiones', value: connectionCount ?? 0 },
            { label: 'Mensajes', value: messageCount ?? 0 },
            { label: 'Bloqueos', value: blockCount ?? 0 },
            { label: 'Emails fallidos', value: failedEmailCount ?? 0, alert: (failedEmailCount ?? 0) > 0 },
            { label: 'Emails en cola', value: pendingEmailCount ?? 0, alert: (pendingEmailCount ?? 0) > 20 },
            { label: 'Rate limits (1h)', value: rateLimitCount ?? 0 },
            { label: 'Feedback', value: feedback?.length ?? 0 },
          ]}
        />

        <UsersSection
          usuarios={(profiles ?? []).map((u: any) => ({
            id: u.id,
            alias: u.alias,
            role: u.role,
            city: u.city,
            is_active: u.is_active,
            created_at: u.created_at,
            email: emailMap[u.id] ?? '—',
            confirmado: !!confirmedMap[u.id],
            acompana: temasDe[u.id]?.acompana ?? [],
            busca: temasDe[u.id]?.busca ?? [],
          }))}
        />

      </Pagina>
    </MarcoApp>
  )
}
