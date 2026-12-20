'use client'

import { useState } from 'react'
import Link from 'next/link'
import { X } from 'lucide-react'
import { sendMessage, markConnectionRead, reportUser } from '@/app/dashboard/actions'
import { BotonReportar } from '@/components/boton-reportar'
import { PautasChat } from '@/components/pautas-chat'
import {
  FRASES_APERTURA,
  FRASES_APERTURA_VOLUNTARIO,
  FRASES_RESPUESTA,
  FRASES_RESPUESTA_BUSCA,
  FRASES_A_ASOCIACION,
  FRASES_DE_ASOCIACION,
} from '@/lib/frases-chat'
import { aMensajeChat } from '@/lib/conversaciones'
import type { MensajeChat } from '@/lib/mensajes'
import { CabeceraChat } from './cabecera-chat'
import { Conversacion } from './conversacion'

type Estado = 'pending' | 'accepted' | 'rejected'

const BOTON_CERRADA =
  'inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-80'

/**
 * La conversación entre quien busca apoyo y quien acompaña. Lo propio de esta:
 * el estado de la solicitud (pendiente, aceptada, cerrada), las pautas, las
 * frases para empezar y que la otra persona puede haberse dado de baja.
 */
export function ChatPersona({
  conexionId,
  mensajes,
  yo,
  otraId,
  otraAlias,
  otraSeFue,
  estado: estadoServidor,
  soyVoluntario,
  soyQuienResponde,
  asociacion = null,
  enlaceOtra,
  respuestasGuardadas = [],
}: {
  conexionId: string
  mensajes: MensajeChat[]
  yo: string
  otraId: string
  otraAlias: string
  /** La otra persona se dio de baja: queda para leer, no para escribir. */
  otraSeFue: boolean
  estado: Estado
  /** Mi lado en esta conversación (no el de mi cuenta). */
  soyVoluntario: boolean
  /** La solicitud me la hicieron a mí: al responder, la acepto. */
  soyQuienResponde: boolean
  /** Si en esta conversación hay una asociación: soy yo, o es la otra parte. */
  asociacion?: 'soy' | 'otra' | null
  /** Adónde lleva el nombre de la otra parte (por defecto, su perfil). */
  enlaceOtra?: string
  /** Si soy la asociación: mis respuestas guardadas (salen siempre, no solo al empezar). */
  respuestasGuardadas?: string[]
}) {
  // Responder acepta la solicitud: se ve al momento, sin esperar al servidor.
  // Lo que diga el servidor manda en cuanto deja de estar pendiente.
  const [aceptadaAqui, setAceptadaAqui] = useState(false)
  const estado: Estado = estadoServidor === 'pending' && aceptadaAqui ? 'accepted' : estadoServidor
  const [verPautas, setVerPautas] = useState(false)
  const rol = soyVoluntario ? 'volunteer' : 'seeker'

  return (
    <>
      <CabeceraChat
        volver="/dashboard/chats"
        titulo={otraAlias}
        subtitulo={asociacion === 'otra' ? 'Ver ficha' : 'Ver perfil'}
        enlace={enlaceOtra ?? `/dashboard/perfil/${otraId}`}
        acciones={
          <>
            {mensajes.length > 0 && (
              <button
                type="button"
                onClick={() => setVerPautas((v) => !v)}
                aria-expanded={verPautas}
                className="rounded-lg px-2 py-1 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                Pautas
              </button>
            )}
            <BotonReportar que="usuario" enviar={(motivo, descripcion) => reportUser(otraId, conexionId, motivo, descripcion)} />
          </>
        }
      />

      {verPautas && mensajes.length > 0 && (
        <div className="relative shrink-0 border-b border-border/60 bg-background px-4 py-3">
          <PautasChat rol={rol} />
          <button
            type="button"
            onClick={() => setVerPautas(false)}
            aria-label="Cerrar pautas"
            className="absolute right-6 top-5 rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <X className="size-4" />
          </button>
        </div>
      )}

      {estado === 'pending' && (
        <div className="shrink-0 border-b border-amber-200 bg-amber-50 px-4 py-2.5 text-center text-xs text-amber-700 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
          {soyQuienResponde ? 'Al responder aceptarás esta solicitud automáticamente.' : 'Tu solicitud está pendiente de respuesta.'}
        </div>
      )}

      <Conversacion
        yo={yo}
        mensajes={mensajes}
        enviar={async (texto) => {
          const res = await sendMessage(conexionId, texto)
          if (res.error) return { error: res.error }
          if (soyQuienResponde) setAceptadaAqui(true)
          return { mensaje: res.message ? aMensajeChat.persona(res.message) : undefined }
        }}
        alVer={() => markConnectionRead(conexionId)}
        canal={{
          nombre: `chat-${conexionId}`,
          escuchas: [
            { evento: 'INSERT', tabla: 'messages', filtro: `connection_id=eq.${conexionId}` },
            // Un cambio de estado (aceptada, cerrada) se pide entero al servidor.
            { evento: 'UPDATE', tabla: 'connections', filtro: `id=eq.${conexionId}` },
          ],
          aMensaje: (fila) => ('content' in fila ? aMensajeChat.persona(fila) : null),
        }}
        // El chat vacío es justo cuando sirven: antes de la primera frase.
        vacio={<PautasChat rol={rol} />}
        sugerencias={
          asociacion === 'soy' && respuestasGuardadas.length > 0
            ? { titulo: 'Vuestras respuestas guardadas:', frases: respuestasGuardadas, siempre: true }
            : {
          titulo: soyQuienResponde ? 'Para contestar, si te ayuda:' : 'Para empezar, si te ayuda:',
          frases:
            asociacion === 'soy'
              ? FRASES_DE_ASOCIACION
              : asociacion === 'otra'
                ? FRASES_A_ASOCIACION
                : soyQuienResponde
            ? soyVoluntario
              ? FRASES_RESPUESTA
              : FRASES_RESPUESTA_BUSCA
            : soyVoluntario
              ? FRASES_APERTURA_VOLUNTARIO
              : FRASES_APERTURA,
              }
        }
        cerrada={
          otraSeFue ? (
            <>
              <p className="mb-1 text-sm font-medium">{otraAlias} ya no está en metoo</p>
              <p className="mb-3 text-xs leading-relaxed text-muted-foreground">
                Eliminó su cuenta. Puedes seguir leyendo lo que os escribisteis, pero no se pueden enviar mensajes nuevos.
              </p>
              <Link href="/dashboard" className={BOTON_CERRADA}>
                Volver a Inicio →
              </Link>
            </>
          ) : estado === 'rejected' ? (
            <>
              <p className="mb-3 text-sm text-muted-foreground">Esta conversación ha terminado.</p>
              <Link href="/dashboard" className={BOTON_CERRADA}>
                Buscar otro voluntario →
              </Link>
            </>
          ) : null
        }
        // Aquí y no solo en los términos: si alguien está mal de verdad, es
        // escribiendo cuando lo está.
        nota={
          <>
            Al otro lado hay una persona, no un profesional, y puede tardar. Si es urgente:{' '}
            <strong className="font-medium">112</strong>.
          </>
        }
      />
    </>
  )
}
