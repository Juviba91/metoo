'use client'

import { aMensajeChat, AUTOR_EQUIPO } from '@/lib/conversaciones'
import type { MensajeChat } from '@/lib/mensajes'
import { Conversacion } from './conversacion'
import type { ResultadoAccion } from '@/lib/acciones'

/**
 * La conversación de una persona con el equipo, vista desde cualquiera de los
 * dos lados: `soyEquipo` dice cuál. Solo el lado de la persona va en vivo: la
 * sesión de Juan no puede leer en vivo los hilos de los demás (la política
 * solo deja ver los propios), así que el admin va con el sondeo.
 */
export function ChatEquipo({
  usuarioId,
  soyEquipo,
  mensajes,
  enviar,
  alVer,
  placeholder,
  vacio,
  nota,
}: {
  usuarioId: string
  soyEquipo: boolean
  mensajes: MensajeChat[]
  enviar: (contenido: string) => Promise<ResultadoAccion>
  alVer?: () => void
  placeholder?: string
  vacio: React.ReactNode
  nota: React.ReactNode
}) {
  return (
    <Conversacion
      yo={soyEquipo ? AUTOR_EQUIPO : usuarioId}
      mensajes={mensajes}
      enviar={enviar}
      alVer={alVer}
      canal={
        soyEquipo
          ? null
          : {
              nombre: `equipo-${usuarioId}`,
              escuchas: [{ evento: 'INSERT', tabla: 'mensajes_equipo', filtro: `usuario_id=eq.${usuarioId}` }],
              aMensaje: (fila) => aMensajeChat.equipo(fila, usuarioId),
            }
      }
      placeholder={placeholder}
      vacio={vacio}
      nota={nota}
    />
  )
}
