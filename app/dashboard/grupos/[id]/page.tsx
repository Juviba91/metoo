import Link from 'next/link'
import { Megaphone } from 'lucide-react'
import { notFound, redirect } from 'next/navigation'
import { createClient, getUser } from '@/lib/supabase/server'
import { Pagina, Volver } from '@/components/pagina'
import { CabeceraGrupo } from '@/components/cabecera-grupo'
import { ChatGrupo } from '@/components/chat/chat-grupo'
import { MarcoChat } from '@/components/chat/marco-chat'
import { aMensajeChat } from '@/lib/conversaciones'
import { cargarGrupo } from '@/lib/grupos-servidor'
import { textoConsentimiento } from '@/lib/grupos'
import { PedirEntrada, RetirarSolicitud, UnirseAGrupo } from './unirse'
import { Aviso, COLORES_AVISO } from '@/components/ui/aviso'
import { cn } from '@/lib/utils'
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
          {ficha.bienvenida && (
            <div className="rounded-xl bg-muted/50 p-4 text-sm leading-relaxed">
              <p className="mb-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">Bienvenida</p>
              <p className="whitespace-pre-line">{ficha.bienvenida}</p>
            </div>
          )}
          {ficha.rechazada ? (
            <Aviso titulo="La asociación no ha aceptado tu solicitud">
              <p>Puedes escribirle desde su ficha si crees que es un error.</p>
            </Aviso>
          ) : ficha.pedida ? (
            <Aviso role="status" titulo="Solicitud enviada">
              <p>Te escribiremos al correo cuando {ficha.organizacion} la acepte.</p>
              <RetirarSolicitud grupoId={ficha.id} />
            </Aviso>
          ) : ficha.solicitud && !ficha.invitacion_valida ? (
            <PedirEntrada grupoId={ficha.id} condiciones={textoConsentimiento(ficha.organizacion)} />
          ) : (
            <UnirseAGrupo
              grupoId={ficha.id}
              codigo={ficha.invitacion_valida ? (invitacion ?? null) : null}
              condiciones={textoConsentimiento(ficha.organizacion)}
            />
          )}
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
        volver={grupo.soyDueno ? '/dashboard/grupos' : '/dashboard/chats'}
        activa="chat"
        pendientes={pendientes ?? 0}
      />
      {grupo.aviso && (
        <Link
          href={`/dashboard/grupos/${id}/tablon`}
          className={cn('flex shrink-0 items-start gap-2 border-b px-4 py-2 text-sm', COLORES_AVISO)}
        >
          <Megaphone className="mt-0.5 size-4 shrink-0 text-amber-700 dark:text-amber-400" />
          <span className="line-clamp-2">{grupo.aviso}</span>
        </Link>
      )}
      <ChatGrupo
        grupoId={id}
        yo={user.id}
        soyDueno={grupo.soyDueno}
        organizacionId={grupo.organizacionId}
        organizacion={grupo.organizacion}
        nombres={nombres}
        mensajes={filasMensajes.map(aMensajeChat.grupo)}
      />
    </MarcoChat>
  )
}
