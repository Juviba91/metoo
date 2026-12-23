import { notFound } from 'next/navigation'
import { createAdminClient } from '@/lib/supabase/admin'
import { MarcoChat } from '@/components/chat/marco-chat'
import { CabeceraChat } from '@/components/chat/cabecera-chat'
import { ChatEquipo } from '@/components/chat/chat-equipo'
import { aMensajeChat } from '@/lib/conversaciones'
import { NOMBRE_EQUIPO } from '@/lib/equipo'
import { responderComoEquipo } from '../actions'
import type { Metadata } from 'next'
import { exigirAdmin } from '@/lib/admin'

export const metadata: Metadata = { title: 'Conversación' }

/**
 * Tu chat con una persona, a pantalla completa y con el mismo aspecto que un
 * chat normal. Arriba, quién es y en qué temas está (desplegable).
 */
export default async function ConversacionEquipoPage({ params }: { params: Promise<{ id: string }> }) {
  await exigirAdmin()

  const { id } = await params
  const admin = createAdminClient()

  const { data: perfil } = await admin
    .from('profiles')
    .select('id, alias, role, city, bio, deleted_at')
    .eq('id', id)
    .maybeSingle()
  if (!perfil || perfil.deleted_at) notFound()

  const [{ data: mensajes }, { data: temas }] = await Promise.all([
    // Los últimos: se piden del final y se dan la vuelta (abajo).
    admin
      .from('mensajes_equipo')
      .select('id, del_equipo, contenido, creado_en')
      .eq('usuario_id', id)
      .order('creado_en', { ascending: false })
      .limit(500),
    admin.from('profile_hashtags').select('role, hashtags(label)').eq('profile_id', id),
  ])

  // Lo de la persona queda leído por ti al abrir la conversación.
  await admin
    .from('mensajes_equipo')
    .update({ leido_en: new Date().toISOString() })
    .eq('usuario_id', id)
    .eq('del_equipo', false)
    .is('leido_en', null)

  const acompana = ((temas ?? []) as any[]).filter((t) => t.role === 'volunteer' && t.hashtags).map((t) => t.hashtags.label)
  const busca = ((temas ?? []) as any[]).filter((t) => t.role === 'seeker' && t.hashtags).map((t) => t.hashtags.label)

  return (
    <MarcoChat>
      <CabeceraChat
        volver="/admin/mensajes"
        titulo={perfil.alias}
        subtitulo={`${perfil.role === 'volunteer' ? '💛 Acompaña' : '🤝 Busca apoyo'}${perfil.city ? ` · ${perfil.city}` : ''}`}
      >
        {(acompana.length > 0 || busca.length > 0 || perfil.bio) && (
          <details className="border-t border-border/40 px-4 py-2 text-sm">
            <summary className="cursor-pointer text-xs text-muted-foreground">Ver su perfil</summary>
            <div className="space-y-1 pb-1 pt-2">
              {acompana.length > 0 && <p>💛 Acompaña en: {acompana.join(', ')}</p>}
              {busca.length > 0 && <p>🤝 Busca apoyo en: {busca.join(', ')}</p>}
              {perfil.bio && <p className="text-muted-foreground">{perfil.bio}</p>}
            </div>
          </details>
        )}
      </CabeceraChat>

      <ChatEquipo
        usuarioId={id}
        soyEquipo
        mensajes={(mensajes ?? []).reverse().map((m) => aMensajeChat.equipo(m, id))}
        enviar={async (contenido) => {
          'use server'
          return responderComoEquipo(id, contenido)
        }}
        placeholder={`Escribe a ${perfil.alias}...`}
        vacio="Todavía no habéis hablado. Escribe tú el primer mensaje."
        nota={`Escribes como «${NOMBRE_EQUIPO}». ${perfil.alias} recibe un aviso por correo (sin el texto) si los tiene activados.`}
      />
    </MarcoChat>
  )
}
