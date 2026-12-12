import { notFound, redirect } from 'next/navigation'
import { createClient, getUser } from '@/lib/supabase/server'
import { Pagina, Volver } from '@/components/pagina'
import { CabeceraGrupo } from '@/components/cabecera-grupo'
import { ChatGrupo } from '@/components/chat/chat-grupo'
import { MarcoChat } from '@/components/chat/marco-chat'
import { aMensajeChat } from '@/lib/conversaciones'
import { cargarGrupo } from '@/lib/grupos-servidor'
import { textoConsentimiento } from '@/lib/grupos'
import { UnirseAGrupo } from './unirse'
import type { Metadata } from 'next'
import { MarcoApp } from '@/components/marco-app'

export const metadata: Metadata = { title: 'Grupo' }

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ invitacion?: string }> }

/**
 * Dentro del grupo: el chat, a pantalla completa como los demás chats. Fuera:
 * la ficha del grupo y, para entrar, lo que se acepta (con casilla). A un grupo
 * con invitación solo se llega con el enlace (`?invitacion=`).
 */
export default async function GrupoPage({ params, searchParams }: Props) {
  const [{ id }, { invitacion }] = await Promise.all([params, searchParams])
  const user = await getUser()
  if (!user) redirect('/auth/login')

  const { dentro, grupo } = await cargarGrupo(id, user.id)

  if (!dentro || !grupo) {
    const supabase = await createClient()
    const { data: fichas } = await supabase.rpc('ficha_grupo', { p_grupo: id, p_codigo: invitacion ?? null })
    const ficha = (fichas ?? [])[0]
    if (!ficha) notFound()
    const n = Number(ficha.miembros)

    return (
      <MarcoApp barra={false}>
        <Pagina ancho="estrecho" abajo="nada">
          <Volver href="/dashboard/grupos">Grupos</Volver>
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Grupo de {ficha.organizacion}</p>
            <h1 className="mt-1 text-2xl font-bold">{ficha.nombre}</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              #{ficha.tema} · {n} {n === 1 ? 'persona' : 'personas'}
            </p>
            {ficha.descripcion && <p className="mt-3 text-sm leading-relaxed">{ficha.descripcion}</p>}
          </div>
          <UnirseAGrupo
            grupoId={ficha.id}
            codigo={ficha.invitacion_valida ? (invitacion ?? null) : null}
            condiciones={textoConsentimiento(ficha.organizacion)}
          />
        </Pagina>
      </MarcoApp>
    )
  }

  const supabase = await createClient()
  // Los 300 últimos: se piden del final y se dan la vuelta.
  const [{ data: filas }, { count: pendientes }] = await Promise.all([
    supabase
      .from('grupo_mensajes')
      .select('id, autor_id, contenido, creado_en, oculto_en, profiles(alias)')
      .eq('grupo_id', id)
      .order('creado_en', { ascending: false })
      .limit(300),
    grupo.soyDueno
      ? supabase.from('grupo_materiales').select('id', { count: 'exact', head: true }).eq('grupo_id', id).eq('estado', 'pendiente')
      : Promise.resolve({ count: 0 }),
  ])

  type FilaMensaje = { id: number; autor_id: string; contenido: string; creado_en: string; oculto_en: string | null; profiles: { alias: string } | null }
  const filasMensajes = ((filas ?? []) as unknown as FilaMensaje[]).reverse()
  const nombres: Record<string, string> = Object.fromEntries(filasMensajes.map((m) => [m.autor_id, m.profiles?.alias ?? 'Alguien']))

  return (
    <MarcoChat>
      <CabeceraGrupo
        grupoId={id}
        nombre={grupo.nombre}
        detalle={grupo.detalle}
        volver="/dashboard/chats"
        activa="chat"
        pendientes={pendientes ?? 0}
      />
      <ChatGrupo
        grupoId={id}
        yo={user.id}
        soyDueno={grupo.soyDueno}
        organizacionId={grupo.organizacionId}
        organizacion={grupo.organizacion}
        equipo={grupo.equipo}
        nombres={nombres}
        mensajes={filasMensajes.map(aMensajeChat.grupo)}
      />
    </MarcoChat>
  )
}
