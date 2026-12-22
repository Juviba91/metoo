import { createClient, getUser } from '@/lib/supabase/server'
import { redirect, notFound } from 'next/navigation'
import { canInteractWith } from '@/app/safety/actions'
import { MarcoChat } from '@/components/chat/marco-chat'
import { ChatPersona } from '@/components/chat/chat-persona'
import { aMensajeChat } from '@/lib/conversaciones'
import { ultimosMensajes } from '@/lib/mensajes-servidor'
import { destinatarioDe } from '@/lib/lados'
import type { Metadata } from 'next'

export const metadata: Metadata = { title: 'Chat' }

export default async function ChatPage({
  params,
}: {
  params: Promise<{ connectionId: string }>
}) {
  const { connectionId } = await params
  const supabase = await createClient()

  const user = await getUser()
  if (!user) redirect('/auth/login')

  const { data: connection } = await supabase
    .from('connections')
    .select(
      'id, status, seeker_id, volunteer_id, abre_voluntario, seeker:seeker_id(alias, deleted_at), volunteer:volunteer_id(alias, deleted_at)',
    )
    .eq('id', connectionId)
    .single()

  if (!connection) notFound()

  const isMember =
    connection.seeker_id === user.id || connection.volunteer_id === user.id
  if (!isMember) notFound()

  const isSeeker = user.id === connection.seeker_id
  const otherProfile = (isSeeker ? connection.volunteer : connection.seeker) as
    | { alias?: string | null; deleted_at?: string | null }
    | null
  const otherAlias = otherProfile?.alias
  const otherDeleted = Boolean(otherProfile?.deleted_at)
  const reportedId = isSeeker ? connection.volunteer_id : connection.seeker_id

  // Nada de esto depende de lo demás: se pide a la vez para no encadenar idas y
  // vueltas antes de poder pintar el chat.
  const [canInteract, messages, { data: org }] = await Promise.all([
    canInteractWith(reportedId),
    ultimosMensajes(supabase, connectionId),
    // ¿Es una conversación con una asociación? (La lleva siempre en el lado de
    // quien acompaña.) Cambian las frases sugeridas y adónde lleva su nombre.
    supabase.from('organizaciones').select('profile_id, slug').eq('profile_id', connection.volunteer_id).maybeSingle(),
  ])

  // Si hay bloqueo en cualquiera de los dos sentidos, la conversación no es
  // accesible ni siquiera entrando por URL directa
  if (!canInteract) notFound()

  const conAsociacion = Boolean(org)
  const soyLaAsociacion = conAsociacion && user.id === connection.volunteer_id
  const { data: respuestas } = soyLaAsociacion
    ? await supabase.from('organizacion_respuestas').select('texto').eq('organizacion_id', user.id).order('orden')
    : { data: null }

  return (
    <MarcoChat>
      <ChatPersona
        conexionId={connectionId}
        mensajes={messages.map(aMensajeChat.persona)}
        yo={user.id}
        otraId={reportedId}
        otraAlias={otherAlias ?? 'Usuario'}
        otraSeFue={otherDeleted}
        estado={connection.status as 'pending' | 'accepted' | 'rejected'}
        soyVoluntario={user.id === connection.volunteer_id}
        soyQuienResponde={user.id === destinatarioDe(connection)}
        asociacion={conAsociacion ? (soyLaAsociacion ? 'soy' : 'otra') : null}
        enlaceOtra={!soyLaAsociacion && org?.slug ? `/asociaciones/${org.slug}` : undefined}
        respuestasGuardadas={(respuestas ?? []).map((r) => r.texto)}
      />
    </MarcoChat>
  )
}
