import type { createClient } from '@/lib/supabase/server'

/** Cuántos mensajes se cargan al abrir un chat. Los mismos que en los grupos. */
export const MENSAJES_POR_CHAT = 300

/**
 * Los últimos mensajes de una conversación, del más antiguo al más nuevo.
 *
 * Se piden del final y se dan la vuelta. Pedirlos desde el principio y sin tope
 * parecía traerlos todos, pero la API de Supabase corta la respuesta (1.000
 * filas por defecto) sin dar error: pasado ese punto, un chat dejaría de
 * enseñar justo los mensajes nuevos.
 */
export async function ultimosMensajes(supabase: Awaited<ReturnType<typeof createClient>>, conexionId: string) {
  const { data } = await supabase
    .from('messages')
    .select('id, sender_id, content, created_at')
    .eq('connection_id', conexionId)
    .order('created_at', { ascending: false })
    .limit(MENSAJES_POR_CHAT)
  return (data ?? []).reverse()
}
