import { createClient, getUser } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { DashboardMatches } from '@/components/dashboard-matches'
import { AvisameTemas } from '@/components/avisame-temas'
import { temasSinAcompanante } from '@/lib/avisos'
import { BookOpen, MapPin, MessageCircle } from 'lucide-react'
import { resendConfirmation } from '@/app/auth/actions'
import { acceptConnection, rejectConnection, toggleAvailability } from '@/app/dashboard/actions'
import { getHiddenUserIds } from '@/app/safety/actions'
import {
  candidatosPara,
  contrario,
  conversacionesVisiblesDe,
  destinatarioDe,
  ladosDe,
  otraPersonaDe,
  temasDelLado,
} from '@/lib/lados'
import Link from 'next/link'
import type { Metadata } from 'next'
import { Pagina, TituloSeccion } from '@/components/pagina'
import { MarcoApp } from '@/components/marco-app'
import { contadoresBarra, precargarBarra } from '@/lib/barra'
import { miAsociacion } from '@/lib/asociaciones-servidor'
import { asociacionesPublicas } from '@/lib/asociaciones-publicas'
import { asociacionesDeMisTemas, asociacionesQueBuscanVoluntarios, proximosEncuentrosDeTemas } from '@/lib/derivacion'
import { BuscanVoluntarios, ProximosEncuentros } from '@/components/inicio-asociaciones'
import { AsociacionesDeTusTemas } from '@/components/asociaciones-de-tus-temas'
import { siguientePaso } from '@/lib/siguiente-paso'
import { TarjetaSaludo } from '@/components/tarjeta-saludo'
import { OfrecerAvisos } from '@/components/ofrecer-avisos'
import { InvitarGuia } from '@/components/invitar-guia'
import { cuandoEs } from '@/lib/fechas'
import { cookies } from 'next/headers'
import { GuiaPrimeraVez } from '@/components/guia-primera-vez'

type Hashtag = { id: string; slug: string; label: string }
type TemaPerfil = { hashtag_id: string; role: string | null; hashtags: Hashtag | null }
type Ficha = {
  alias: string | null
  city: string | null
  deleted_at: string | null
  bio?: string | null
  profile_hashtags?: TemaPerfil[]
}
/** Una conversación con las fichas de los dos lados, tal como la trae la consulta de abajo. */
type Conexion = {
  id: string
  status: string
  seeker_id: string
  volunteer_id: string
  abre_voluntario: boolean
  seeker: Ficha | null
  volunteer: Ficha | null
}
type Candidato = {
  id: string
  role: string
  alias: string
  city: string | null
  bio: string | null
  stage: string | null
  support_modes: string[] | null
  profile_hashtags: TemaPerfil[]
}

export const metadata: Metadata = { title: 'Inicio' }

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ tag?: string }>
}) {
  const supabase = await createClient()
  const user = await getUser()

  if (!user) redirect('/auth/login')
  precargarBarra()

  // Se llega aquí desde /temas con el tema ya elegido.
  const { tag: temaInicial } = await searchParams

  // Todo en una sola tanda. Antes iban primero el perfil y los bloqueos, y solo
  // después el resto, porque la lista de personas se filtraba por bloqueados en
  // la consulta. Eran dos idas y vueltas a Supabase seguidas antes de pintar
  // nada; ahora los bloqueados se quitan aquí, igual que ya se hacía con las
  // conversaciones (conversacionesVisiblesDe).
  const [
    { data: profile },
    hiddenIds,
    { data: todos },
    { data: connections },
    { data: allHashtags },
    { data: guias },
    { data: misAvisos },
    { data: guiaLeida },
    esAsociacion,
    todasAsociaciones,
    { data: heEscritoGuia },
  ] = await Promise.all([
    supabase
      .from('profiles')
      // Las columnas que se usan, no `*`. Además de traer de menos por la
      // red, `*` ata esta consulta a todas las columnas de la tabla: basta con
      // que una sea nueva y aún no esté migrada, o que tenga la lectura
      // revocada, para que PostgREST rechace la consulta entera y devuelva
      // `null` — que es lo mismo que devuelve un usuario sin perfil, así que
      // el inicio te manda al onboarding en vez de cargar.
      .select('role, alias, city, bio, is_active, profile_hashtags(hashtag_id, role, hashtags(id, slug, label))')
      .eq('id', user.id)
      .single(),

    getHiddenUserIds(),

    // Ya no se filtra por el papel contrario en la consulta: quien está a los dos
    // lados sale en las dos listas, y el lado de cada tema vive en
    // `profile_hashtags`. Se traen los activos y se reparten abajo (candidatosPara).
    supabase
      .from('profiles')
      .select('id, role, alias, city, bio, stage, support_modes, profile_hashtags(hashtag_id, role, hashtags(id, slug, label))')
      .eq('is_active', true)
      .neq('id', user.id)
      .limit(200),

    // Las de las dos puntas: las que pedí yo (soy quien busca) y las que me
    // pidieron a mí (soy quien acompaña). Con una cuenta a los dos lados puede
    // haber de las dos.
    supabase
      .from('connections')
      .select(
        'id, status, seeker_id, volunteer_id, abre_voluntario, seeker:seeker_id(alias, city, deleted_at, bio, profile_hashtags(hashtag_id, role, hashtags(id, slug, label))), volunteer:volunteer_id(alias, city, deleted_at, bio, profile_hashtags(hashtag_id, role, hashtags(id, slug, label)))',
      )
      .or(`seeker_id.eq.${user.id},volunteer_id.eq.${user.id}`)
      .order('created_at', { ascending: false }),

    supabase.from('hashtags').select('id, slug, label').order('label'),

    // Las cuatro con más escrito. El listado entero está en /guias.
    supabase
      .from('guias_temas')
      .select('tema_slug, tema, aportaciones')
      .order('aportaciones', { ascending: false })
      .limit(4),

    // Dentro del Promise.all, no después: colgando de un `await` propio añadía
    // una ida y vuelta más antes de poder pintar la pestaña.
    // Sin condicionar al papel: para quien no recibe solicitudes devuelve 0, y
    // quien está a los dos lados tiene que verlas aunque se registrara buscando.

    // Aparte del perfil a propósito: son columnas y tablas nuevas, y si la
    // migración aún no está aplicada solo falla esto (se trata como vacío), no
    // la consulta del perfil, que mandaría al onboarding.
    supabase.from('avisos_tema').select('hashtag_id').eq('profile_id', user.id),
    supabase.from('profiles').select('guia_voluntario_leida_en').eq('id', user.id).maybeSingle(),
    // Una asociación no busca ni acompaña: su inicio es su panel (estado del
    // alta, ficha, equipo y grupos). Si la migración no está, `data` es null y
    // no cambia nada.
    miAsociacion(user.id),
    // Para enseñar asociaciones a todo el mundo (no solo a quien busca): va en la
    // misma tanda, sin añadir una ida y vuelta.
    asociacionesPublicas(),
    // «¿Has escrito ya una guía?»: la tabla no se puede leer desde la app. Si la
    // función aún no está (migración sin aplicar), `data` es null y no se invita.
    supabase.rpc('he_escrito_guia'),
  ])

  if (!profile) redirect('/onboarding')
  if (esAsociacion) redirect('/dashboard/asociacion')

  // De qué lados estoy: acompaño en unos temas y busco apoyo en otros, o solo en
  // uno de los dos. Todo lo de abajo depende de esto, no de `profile.role`.
  // Los embebidos de PostgREST no salen tipados del cliente: se dice una vez, aquí,
  // qué forma traen, en vez de ir con `any` por toda la página.
  const misTemas = (profile.profile_hashtags ?? []) as unknown as TemaPerfil[]
  const lados = ladosDe(profile.role, misTemas)

  const ocultos = new Set(hiddenIds)
  const matches = ((todos ?? []) as unknown as Candidato[]).filter((p) => !ocultos.has(p.id))

  const visibleConnections = conversacionesVisiblesDe((connections ?? []) as unknown as Conexion[], user.id, hiddenIds)

  // Map otherUserId -> connectionId for non-rejected connections
  const connectedTo = Object.fromEntries(
    visibleConnections
      .filter((c) => c.status !== 'rejected')
      .map((c) => [otraPersonaDe(c, user.id).id, c.id] as const)
      .filter(([otherId]) => Boolean(otherId)),
  ) as Record<string, string>


  const candidatos = candidatosPara(lados, matches)

  // Mis temas de «lo estoy viviendo» sin nadie que acompañe: se ofrece aviso.
  const sinNadie = lados.busca
    ? temasSinAcompanante(misTemas, candidatos.voluntarios)
        .map((t) => t.hashtags)
        .filter((h): h is Hashtag => Boolean(h))
    : []
  const avisosPedidos = ((misAvisos ?? []) as { hashtag_id: string }[]).map((a) => a.hashtag_id)

  // Las asociaciones de los temas en los que busco apoyo.
  const temasQueBusco = lados.busca
    ? misTemas
        .filter((t) => (t.role ?? profile.role) === 'seeker')
        .map((t) => t.hashtags?.slug)
        .filter((slug): slug is string => Boolean(slug))
    : []
  // Las de mis temas si las hay; si no (otro tema, o quien solo acompaña), unas
  // pocas de las que hay, para que cualquiera pueda ver quién está en metoo.
  const asociacionesMias = temasQueBusco.length ? asociacionesDeMisTemas(todasAsociaciones, temasQueBusco) : []
  const asociacionesDeTusTemas = asociacionesMias.length > 0
  const asociacionesAMostrar = asociacionesDeTusTemas ? asociacionesMias : todasAsociaciones.slice(0, 3)

  // A quien acompaña: las de sus temas que buscan voluntarios.
  const temasQueAcompano = lados.acompana
    ? misTemas
        .filter((t) => (t.role ?? profile.role) === 'volunteer')
        .map((t) => t.hashtags?.slug)
        .filter((slug): slug is string => Boolean(slug))
    : []
  const buscanVoluntarios = asociacionesQueBuscanVoluntarios(todasAsociaciones, temasQueAcompano)
  // Los encuentros abiertos de cualquiera de mis temas, busque o acompañe.
  const encuentrosDeTema = proximosEncuentrosDeTemas(
    todasAsociaciones,
    misTemas.map((t) => t.hashtags?.slug).filter((slug): slug is string => Boolean(slug)),
  )
  // Si no hay voluntario en un tema, las asociaciones de ese tema, en el mismo aviso.
  const slugsSinNadie = new Set(sinNadie.map((t) => t.slug))
  const asociacionesSinNadie = todasAsociaciones
    .filter((a) => a.temas.some((t) => slugsSinNadie.has(t.slug)))
    .slice(0, 3)
    .map((a) => ({ slug: a.slug, nombre: a.nombre }))

  // La guía de cómo acompañar, mientras no se haya leído. Si la columna aún no
  // existe, `guiaLeida` es null y no se enseña: mejor eso que insistir.
  const guiaVista = (await cookies()).has('metoo_guia_vista')
  const mostrarGuiaVoluntario =
    lados.acompana && !guiaVista && guiaLeida !== null && !guiaLeida?.guia_voluntario_leida_en

  // Solo para saber si falta añadir temas al perfil.
  const ownHashtags = misTemas.filter((ph) => ph.hashtags)

  // Una solicitud sin contestar (me la hicieron a mí y quien escribe sigue en metoo)
  // pide una acción; el resto son conversaciones. Mezcladas, la solicitud se
  // perdía entre las demás tarjetas.
  const esSolicitud = (c: Conexion) =>
    c.status === 'pending' &&
    destinatarioDe(c) === user.id &&
    !otraPersonaDe(c, user.id).ficha?.deleted_at
  const solicitudes = visibleConnections.filter(esSolicitud)
  const conversaciones = visibleConnections.filter((c) => !esSolicitud(c))
  const MAX_CONVERSACIONES = 3

  // El saludo de arriba y la única cosa que sugerimos. Los mensajes sin leer
  // salen de los contadores de la barra, que ya se piden en paralelo (no suma
  // ninguna consulta).
  const { noLeidos } = await contadoresBarra()
  const labelTema = (t: TemaPerfil | undefined) => t?.hashtags?.label ?? null
  const primeroSeeker = misTemas.find((t) => (t.role ?? profile.role) === 'seeker')
  const primeroVoluntario = misTemas.find((t) => (t.role ?? profile.role) === 'volunteer')
  const buscadorSinHablar = lados.acompana ? candidatos.buscadores.find((c) => !connectedTo[c.id]) : undefined
  const pasoSugerido = siguientePaso({
    alias: profile.alias,
    solicitud: solicitudes[0]
      ? { alias: otraPersonaDe(solicitudes[0], user.id).ficha?.alias ?? 'Alguien' }
      : null,
    sinLeer: noLeidos,
    busca: lados.busca ? { voluntarios: candidatos.voluntarios.length, tema: labelTema(primeroSeeker) } : null,
    yaHablo: visibleConnections.some((c) => c.status !== 'rejected'),
    buscadorSinHablar: buscadorSinHablar
      ? { id: buscadorSinHablar.id, alias: buscadorSinHablar.alias, tema: labelTema(primeroVoluntario) }
      : null,
    encuentro: encuentrosDeTema[0]
      ? { id: encuentrosDeTema[0].id, titulo: encuentrosDeTema[0].titulo, cuando: cuandoEs(encuentrosDeTema[0].empieza_en) }
      : null,
  })

  const statusLabel: Record<string, string> = {
    pending: 'Pendiente',
    accepted: 'Activa',
    rejected: 'Cerrada',
  }

  return (
    <MarcoApp burbuja>
      <Pagina ancho="ancho" abajo="burbuja">
        {/* Email confirmation banner */}
        {!user.email_confirmed_at && (
          <div className="flex items-center justify-between gap-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 dark:border-amber-800 dark:bg-amber-950/30">
            <p className="text-sm text-amber-800 dark:text-amber-200">
              ✉️ Confirma tu correo para no perder el acceso a tu cuenta.
            </p>
            <form
              action={async () => {
                'use server'
                await resendConfirmation()
              }}
            >
              <Button type="submit" size="sm" variant="outline" className="shrink-0 text-xs">
                Reenviar
              </Button>
            </form>
          </div>
        )}

        {/* Tu perfil ya tiene su pestaña: aquí repetía la misma tarjeta arriba
            del todo y empujaba las conversaciones hacia abajo. Solo quedan los
            dos avisos que sí piden hacer algo. */}
        <h1 className="sr-only">Inicio</h1>

        {pasoSugerido && <TarjetaSaludo paso={pasoSugerido} />}

        {/* Cuando ya hay una conversación pedida (por ti o a ti): es cuando el aviso
            al móvil sirve. Solo sale si este dispositivo puede y aún no los tiene. */}
        {visibleConnections.some((c) => c.status !== 'rejected') && <OfrecerAvisos />}

        {mostrarGuiaVoluntario && <GuiaPrimeraVez />}

        {ownHashtags.length === 0 && (
          <Link
            href="/dashboard/perfil/editar"
            className="block rounded-xl border border-primary/25 bg-primary/5 p-4 transition-colors hover:bg-primary/10"
          >
            <p className="text-sm font-semibold">Añade tus temas al perfil</p>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              Sin ellos nadie puede encontrarte, y tú no ves a quién te puede ayudar. →
            </p>
          </Link>
        )}

        {lados.acompana && !profile.is_active && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-muted/40 p-4">
            <p className="text-xs leading-relaxed text-muted-foreground">
              Ahora mismo no estás disponible: no sales en las búsquedas y nadie puede escribirte.
            </p>
            <form action={toggleAvailability.bind(null, true)}>
              <Button type="submit" size="sm" variant="outline" className="shrink-0 text-xs">
                Estar disponible
              </Button>
            </form>
          </div>
        )}

        {/* Solicitudes: lo único que pide una respuesta, arriba y aparte. */}
        {solicitudes.length > 0 && (
          <div id="te-han-escrito" className="scroll-mt-16">
            <TituloSeccion>
              <MessageCircle className="size-5" />
              Te han escrito
            </TituloSeccion>
            <div className="grid gap-3 sm:grid-cols-2">
              {solicitudes.map((conn) => {
                // Mi lado en ESTA conversación, que no es el de mi cuenta.
                const { ficha: other } = otraPersonaDe(conn, user.id)
                const seFue = Boolean(other?.deleted_at)
                // Una solicitud de quien ya no está no se puede aceptar: se
                // enseña la conversación, pero sin botones que no hacen nada.
                const esParaMi =
                  conn.status === 'pending' && destinatarioDe(conn) === user.id && !seFue

                if (esParaMi) {
                  const seekerTags = (other?.profile_hashtags ?? [])
                    .map((ph) => ph.hashtags)
                    .filter((h): h is Hashtag => Boolean(h))
                    .slice(0, 4)
                  return (
                    <div key={conn.id} className="rounded-xl border border-primary/25 bg-primary/5 p-4">
                      <div className="mb-3">
                        <div className="mb-2 flex items-start justify-between gap-2">
                          <div>
                            <p className="font-semibold">{other?.alias ?? 'Usuario'}</p>
                            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                              {other?.city && (
                                <span className="flex items-center gap-1">
                                  <MapPin className="size-3" /> {other.city}
                                </span>
                              )}
                            </div>
                          </div>
                          <Link
                            href={`/dashboard/chat/${conn.id}`}
                            className="shrink-0 text-xs text-muted-foreground hover:text-foreground hover:underline"
                          >
                            Ver mensaje →
                          </Link>
                        </div>
                        {other?.bio && (
                          <p className="mb-2 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                            {other.bio}
                          </p>
                        )}
                        {seekerTags.length > 0 && (
                          <div className="flex flex-wrap gap-1">
                            {seekerTags.map((tag) => (
                              <span
                                key={tag.id}
                                className="rounded-full border border-border px-2 py-0.5 text-xs text-muted-foreground"
                              >
                                #{tag.label}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                      <div className="flex gap-2">
                        <form action={acceptConnection.bind(null, conn.id)} className="flex-1">
                          <Button type="submit" size="sm" className="w-full">
                            Aceptar
                          </Button>
                        </form>
                        <form action={rejectConnection.bind(null, conn.id)} className="flex-1">
                          <Button
                            type="submit"
                            size="sm"
                            variant="outline"
                            className="w-full text-destructive hover:text-destructive"
                          >
                            Rechazar
                          </Button>
                        </form>
                      </div>
                    </div>
                  )
                }
                return null
              })}
            </div>
          </div>
        )}

        {/* Las últimas conversaciones. Todas están en la pestaña Chats. */}
        {conversaciones.length > 0 && (
          <div>
            <TituloSeccion>
              <MessageCircle className="size-5" />
              Tus conversaciones
            </TituloSeccion>
            <div className="grid gap-3 sm:grid-cols-2">
              {conversaciones.slice(0, MAX_CONVERSACIONES).map((conn) => {
                const { ficha: other } = otraPersonaDe(conn, user.id)
                const seFue = Boolean(other?.deleted_at)
                return (
                  <Link
                    key={conn.id}
                    href={`/dashboard/chat/${conn.id}`}
                    className="flex items-center justify-between rounded-xl border border-border p-4 transition-colors hover:bg-muted/40"
                  >
                    <div>
                      <p className="font-semibold">{other?.alias ?? 'Usuario'}</p>
                      {seFue ? (
                        <p className="text-xs text-muted-foreground">Ya no está en metoo</p>
                      ) : (
                        other?.city && (
                          <p className="flex items-center gap-1 text-xs text-muted-foreground">
                            <MapPin className="size-3" /> {other.city}
                          </p>
                        )
                      )}
                    </div>
                    <span
                      className={`text-xs font-medium ${
                        seFue
                          ? 'text-muted-foreground'
                          : conn.status === 'accepted'
                            ? 'text-green-600'
                            : conn.status === 'rejected'
                              ? 'text-destructive'
                              : 'text-muted-foreground'
                      }`}
                    >
                      {seFue ? 'Cuenta eliminada' : (statusLabel[conn.status] ?? conn.status)}
                    </span>
                  </Link>
                )
              })}
            </div>
            {conversaciones.length > MAX_CONVERSACIONES && (
              <Link
                href="/dashboard/chats"
                prefetch
                className="mt-3 block text-center text-sm text-muted-foreground hover:text-foreground hover:underline"
              >
                Ver las {conversaciones.length} conversaciones →
              </Link>
            )}
          </div>
        )}

        {/* Matches with search */}
        {/* Una lista por cada lado en el que estoy. Quien solo está de uno ve
            la de siempre; quien está de los dos, las dos. En cada una, de cada
            persona solo salen los temas en los que os podéis ayudar. */}
        {(['seeker', 'volunteer'] as const)
          .filter((lado) => (lado === 'seeker' ? lados.busca : lados.acompana))
          .map((lado) => {
            const lista = lado === 'seeker' ? candidatos.voluntarios : candidatos.buscadores
            return (
              <div key={lado} id={`lista-${lado}`} className="scroll-mt-16 space-y-4">
                {lado === 'seeker' && <AvisameTemas temas={sinNadie} pedidos={avisosPedidos} asociaciones={asociacionesSinNadie} />}
                <DashboardMatches
                  matches={lista.map((m) => ({
                    ...m,
                    profile_hashtags: temasDelLado(contrario(lado), m.profile_hashtags ?? []),
                  }))}
                  role={lado}
                  connectedTo={connectedTo}
                  allHashtags={allHashtags ?? []}
                  initialHashtag={temaInicial ?? null}
                />
              </div>
            )
          })}

        <BuscanVoluntarios asociaciones={buscanVoluntarios} />

        <ProximosEncuentros encuentros={encuentrosDeTema} />

        <AsociacionesDeTusTemas asociaciones={asociacionesAMostrar} deTusTemas={asociacionesDeTusTemas} />

        {/* Guías por tema.
            A todo el mundo, y no solo a los voluntarios: para quien busca
            apoyo es lo único de la app que sirve ahora mismo, sin esperar a
            que alguien conteste. */}
        <div>
          <TituloSeccion>
            <BookOpen className="size-5" />
            Guías
          </TituloSeccion>
          {lados.acompana && heEscritoGuia === false && <InvitarGuia tema={primeroVoluntario?.hashtags?.slug ?? null} />}
          <p className="mb-4 text-sm leading-relaxed text-muted-foreground">
            Lo que escriben personas que han pasado por esa experiencia: lo práctico
            que nadie te cuenta.
          </p>

          {(guias ?? []).length === 0 ? (
            <p className="rounded-xl border border-dashed border-border px-4 py-3 text-sm text-muted-foreground">
              Todavía no hay ninguna guía escrita.{' '}
              <Link href="/guias" prefetch className="font-medium text-foreground underline-offset-2 hover:underline">
                Ver de qué van →
              </Link>
            </p>
          ) : (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                {(guias ?? []).map((g) => (
                  <Link
                    key={g.tema_slug}
                    href={`/guias/${g.tema_slug}`}
                    className="rounded-xl border border-border p-4 transition-colors hover:bg-muted/40"
                  >
                    <p className="font-semibold">{g.tema}</p>
                    <p className="mt-2 text-xs text-muted-foreground">
                      {g.aportaciones === 1 ? '1 aportación' : `${g.aportaciones} aportaciones`}
                    </p>
                  </Link>
                ))}
              </div>
              <Link
                href="/guias"
                prefetch
                className="mt-4 block w-full rounded-lg border border-border py-2.5 text-center text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                Ver más
              </Link>
            </>
          )}
        </div>

      </Pagina>
    </MarcoApp>
  )
}
