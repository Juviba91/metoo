import { createClient, getUser } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { getHiddenUserIds } from '@/app/safety/actions'
import { conversacionesVisiblesDe, ladosDe, otraPersonaDe } from '@/lib/lados'
import { MapPin } from 'lucide-react'
import Link from 'next/link'
import { NOMBRE_EQUIPO } from '@/lib/equipo'
import { conversacionSinLeer } from '@/lib/sin-leer'
import type { Metadata } from 'next'
import { Pagina, CabeceraPagina, TituloSeccion } from '@/components/pagina'
import { TarjetaGrupo } from '@/components/tarjeta-grupo'
import { repartirGrupos, type GrupoVisible } from '@/lib/grupos'
import { Users } from 'lucide-react'
import { Etiqueta } from '@/components/etiqueta'
import { TarjetaConversacion } from '@/components/tarjeta-conversacion'
import { EstadoVacio } from '@/components/estado-vacio'
import { MarcoApp } from '@/components/marco-app'
import { precargarBarra } from '@/lib/barra'

export const metadata: Metadata = { title: 'Chats' }

const statusLabel: Record<string, string> = {
  pending: 'Pendiente',
  accepted: 'Activa',
  rejected: 'Cerrada',
}

const COLOR_ESTADO: Record<string, string> = {
  pending: 'text-muted-foreground',
  accepted: 'text-green-600',
  rejected: 'text-destructive',
}

export default async function ChatsPage() {
  const supabase = await createClient()
  const user = await getUser()
  if (!user) redirect('/auth/login')
  precargarBarra()

  const { data: profile } = await supabase
    .from('profiles')
    .select('id, role, profile_hashtags(role)')
    .eq('id', user.id)
    .single()

  if (!profile) redirect('/onboarding')

  const lados = ladosDe(profile.role, profile.profile_hashtags ?? [])
  const mensajeVacio =
    lados.busca && lados.acompana
      ? 'Contacta con alguien desde Inicio, o espera a que te escriban.'
      : lados.busca
        ? 'Contacta a un voluntario desde Inicio.'
        : 'Las personas que te contacten aparecerán aquí.'

  // Las de las dos puntas: con una cuenta a los dos lados hay de las dos.
  const connectionsQuery = supabase
    .from('connections')
    .select(
      'id, status, seeker_id, volunteer_id, abre_voluntario, seeker_last_read_at, volunteer_last_read_at, seeker:seeker_id(alias, city, deleted_at), volunteer:volunteer_id(alias, city, deleted_at)',
    )
    .or(`seeker_id.eq.${user.id},volunteer_id.eq.${user.id}`)
    .order('created_at', { ascending: false })

  const [{ data: allConnections }, hiddenIds, { data: ultimoEquipo }, { data: gruposData }] = await Promise.all([
    connectionsQuery,
    getHiddenUserIds(),
    // El chat con el equipo de metoo. Si la migración aún no está aplicada,
    // `data` es null y simplemente no se enseña.
    supabase
      .from('mensajes_equipo')
      .select('del_equipo, contenido, leido_en')
      .eq('usuario_id', user.id)
      .order('creado_en', { ascending: false })
      .limit(1),
    // Los grupos en los que estás. Sin la migración de grupos, `data` es null
    // y la sección no sale.
    supabase.rpc('grupos_visibles'),
  ])
  const { mios: misGrupos } = repartirGrupos((gruposData ?? []) as GrupoVisible[], new Set())
  const hayGrupos = (gruposData ?? []).length > 0
  const equipo = (ultimoEquipo ?? [])[0] as { del_equipo: boolean; contenido: string; leido_en: string | null } | undefined
  const equipoSinLeer = Boolean(equipo?.del_equipo && !equipo.leido_en)

  // Mismo criterio que en Inicio: fuera las de gente bloqueada, y a quien
  // busca apoyo no se le enseñan las rechazadas. Estaba solo en Inicio, así que
  // la tarjeta roja de "Cerrada" seguía apareciendo aquí.
  const connections = conversacionesVisiblesDe((allConnections ?? []) as any[], user.id, hiddenIds)

  // Sin condicionar al papel: quien está a los dos lados recibe solicitudes
  // aunque se registrara buscando, y para quien no las recibe devuelve 0.

  // Último mensaje de cada conversación. Antes se lanzaba una consulta por
  // conversación (N+1): con la lista abierta eso son N idas y vueltas, y esta
  // pantalla es una de las cuatro pestañas. Ahora va en una sola: se piden los
  // mensajes de todas las conexiones ordenados por fecha y se queda el primero
  // de cada una, que por el orden es el más reciente.
  const connectionIds = connections.map((c: any) => c.id)
  const lastMessages: Record<string, { content: string; sender_id: string; created_at: string }> = {}

  if (connectionIds.length > 0) {
    const { data: recent } = await supabase
      .from('messages')
      .select('connection_id, content, sender_id, created_at')
      .in('connection_id', connectionIds)
      .order('created_at', { ascending: false })
      .limit(500)

    for (const m of recent ?? []) {
      if (!lastMessages[m.connection_id]) {
        lastMessages[m.connection_id] = { content: m.content, sender_id: m.sender_id, created_at: m.created_at }
      }
    }
  }

  return (
    <MarcoApp burbuja>
      <Pagina ancho="ancho" abajo="burbuja">
        <CabeceraPagina titulo="Tus conversaciones" />

        {/* Equipo y conversaciones van juntos, con la misma separación entre
            tarjetas: antes el Equipo quedaba suelto, a 32 px del resto. */}
        <div className="space-y-3">
          {/* Solo cuando el equipo ya te ha escrito o tú a él. */}
          {equipo && (
            <TarjetaConversacion
              href="/dashboard/equipo"
              titulo={NOMBRE_EQUIPO}
              // Para que no se confunda con alguien de la comunidad: aquí escribe
              // metoo primero, y en el resto de chats escribe quien busca apoyo.
              junto={<Etiqueta>Equipo</Etiqueta>}
              sinLeer={equipoSinLeer}
              linea={`${equipo.del_equipo ? '' : 'Tú: '}${equipo.contenido}`}
              destacada
            />
          )}

          {connections.length === 0 ? (
            <EstadoVacio icono="💬">
              <p>{equipo ? 'Todavía no has hablado con nadie de la comunidad.' : 'Todavía no tienes conversaciones.'}</p>
              <p>
                {mensajeVacio}
              </p>
            </EstadoVacio>
          ) : (
            // `grid-cols-1` y `min-w-0`: sin ellos la columna crece con el texto del
            // último mensaje en vez de recortarlo, y la tarjeta se salía de la
            // pantalla (802 px de ancho en un móvil de 390).
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {(connections as any[]).map((conn) => {
                const { ficha: other } = otraPersonaDe(conn, user.id)
                const last = lastMessages[conn.id]
                const lastIsMe = last?.sender_id === user.id
                const seFue = Boolean(other?.deleted_at)
                const sinLeer = !seFue && conversacionSinLeer(conn, last, user.id)
                return (
                  <TarjetaConversacion
                    key={conn.id}
                    href={`/dashboard/chat/${conn.id}`}
                    titulo={other?.alias ?? 'Usuario'}
                    estado={
                      <span className={seFue ? 'text-muted-foreground' : COLOR_ESTADO[conn.status]}>
                        {seFue ? 'Cuenta eliminada' : (statusLabel[conn.status] ?? conn.status)}
                      </span>
                    }
                    sinLeer={sinLeer}
                    linea={
                      last ? (
                        `${lastIsMe ? 'Tú: ' : ''}${last.content}`
                      ) : other?.city ? (
                        <span className="flex items-center gap-1">
                          <MapPin className="size-3" /> {other.city}
                        </span>
                      ) : null
                    }
                  />
                )
              })}
            </div>
          )}
        </div>

        {/* Los grupos, debajo de las conversaciones de uno a uno: son otra
            cosa (varias personas y una organización que modera). */}
        {(misGrupos.length > 0 || hayGrupos) && (
          <section>
            <TituloSeccion
              accion={
                <Link href="/dashboard/grupos" className="text-sm text-muted-foreground underline-offset-2 hover:text-foreground hover:underline">
                  {misGrupos.length > 0 ? 'Ver todos' : 'Ver grupos'}
                </Link>
              }
            >
              <Users /> Grupos
            </TituloSeccion>
            {misGrupos.length > 0 ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {misGrupos.map((g) => (
                  <TarjetaGrupo key={g.id} grupo={g} />
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                Hay grupos de asociaciones donde hablar entre varias personas de un mismo tema.
              </p>
            )}
          </section>
        )}
      </Pagina>
    </MarcoApp>
  )
}
