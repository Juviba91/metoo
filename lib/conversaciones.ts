import type { MensajeChat } from '@/lib/mensajes'

/**
 * De la fila de cada tabla al mensaje común. Lo usan las páginas (lo que viene
 * del servidor) y los chats (lo que llega en vivo), así que es el mismo
 * camino para los dos.
 */
type Fila = Record<string, unknown>

/** Quién escribe en el chat del equipo cuando escribe el equipo. */
export const AUTOR_EQUIPO = 'equipo'

export const aMensajeChat = {
  /** `messages`: conversación de uno a uno. */
  persona: (f: Fila): MensajeChat => ({
    id: String(f.id),
    autorId: String(f.sender_id),
    contenido: String(f.content),
    creadoEn: String(f.created_at),
  }),

  /** `mensajes_equipo`: el equipo escribe como 'equipo'; la persona, con su id. */
  equipo: (f: Fila, usuarioId: string): MensajeChat => ({
    id: String(f.id),
    autorId: f.del_equipo ? AUTOR_EQUIPO : usuarioId,
    contenido: String(f.contenido),
    creadoEn: String(f.creado_en),
  }),

  /** `grupo_mensajes`. */
  grupo: (f: Fila): MensajeChat => ({
    id: String(f.id),
    autorId: String(f.autor_id),
    contenido: String(f.contenido),
    creadoEn: String(f.creado_en),
    oculto: Boolean(f.oculto_en),
  }),
}
