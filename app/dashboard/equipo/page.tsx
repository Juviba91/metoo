import { redirect } from 'next/navigation'
import { createClient, getUser } from '@/lib/supabase/server'
import { MarcoChat } from '@/components/chat/marco-chat'
import { CabeceraChat } from '@/components/chat/cabecera-chat'
import { ChatEquipo } from '@/components/chat/chat-equipo'
import { NOMBRE_EQUIPO } from '@/lib/equipo'
import { aMensajeChat } from '@/lib/conversaciones'
import { enviarAlEquipo, marcarEquipoLeido } from './actions'
import type { Metadata } from 'next'

export const metadata: Metadata = { title: NOMBRE_EQUIPO }

/**
 * La conversación de una persona con el equipo de metoo. Una sola, siempre la
 * misma, a pantalla completa como el resto de chats. La escribe Juan desde el
 * panel de admin; el primer mensaje sale solo.
 */
export default async function EquipoPage() {
  const supabase = await createClient()
  const user = await getUser()
  if (!user) redirect('/auth/login')

  const { data: mensajes } = await supabase
    // Los últimos: se piden del final y se dan la vuelta (abajo).
    .from('mensajes_equipo')
    .select('id, del_equipo, contenido, creado_en')
    .eq('usuario_id', user.id)
    .order('creado_en', { ascending: false })
    .limit(500)

  return (
    <MarcoChat>
      <CabeceraChat volver="/dashboard/chats" titulo={NOMBRE_EQUIPO} subtitulo="Te escribe Juan, del Equipo de metoo" />
      <ChatEquipo
        usuarioId={user.id}
        soyEquipo={false}
        mensajes={(mensajes ?? []).reverse().map((m) => aMensajeChat.equipo(m, user.id))}
        enviar={enviarAlEquipo}
        alVer={marcarEquipoLeido}
        vacio="Todavía no hay mensajes. Si tienes cualquier duda o idea, escríbenos."
        nota={
          <>
            Al otro lado hay una persona, no un profesional. Si es urgente: <strong className="font-medium">112</strong>.
          </>
        }
      />
    </MarcoChat>
  )
}
