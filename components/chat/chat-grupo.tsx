'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Eye, EyeOff } from 'lucide-react'
import { BotonReportar } from '@/components/boton-reportar'
import { Etiqueta } from '@/components/etiqueta'
import { aMensajeChat } from '@/lib/conversaciones'
import type { MensajeChat } from '@/lib/mensajes'
import { enviarAGrupo, marcarGrupoLeido, ocultarMensajeGrupo, reportarMensajeGrupo } from '@/app/dashboard/grupos/actions'
import { Conversacion } from './conversacion'
import { MensajeError } from '@/components/ui/mensaje-error'

const BOTON_ICONO = 'rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground'

/**
 * El chat de un grupo: varias personas, cada mensaje ajeno con su alias. Los de
 * la cuenta de la asociación salen con su nombre, y los de su equipo con su
 * alias y la insignia de la asociación. Quien modera ve también lo
 * oculto (atenuado) y lo oculta o lo vuelve a mostrar; los demás reportan.
 */
export function ChatGrupo({
  grupoId,
  yo,
  soyDueno,
  organizacionId,
  organizacion,
  equipo,
  nombres,
  mensajes,
}: {
  grupoId: string
  yo: string
  soyDueno: boolean
  organizacionId: string
  organizacion: string
  /** Quién es del equipo de la asociación. */
  equipo: string[]
  /** Alias de quien ha escrito, por id. */
  nombres: Record<string, string>
  mensajes: MensajeChat[]
}) {
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)

  return (
    <>
      <MensajeError pequeno className="shrink-0 px-4 pt-2">{error}</MensajeError>
      <Conversacion
        yo={yo}
        mensajes={mensajes}
        enviar={(texto) => enviarAGrupo(grupoId, texto)}
        alVer={() => marcarGrupoLeido(grupoId)}
        canal={{
          nombre: `grupo-${grupoId}`,
          escuchas: [{ evento: '*', tabla: 'grupo_mensajes', filtro: `grupo_id=eq.${grupoId}` }],
          // Si escribe alguien que acaba de entrar, su alias aún no está: se pide la página.
          aMensaje: (fila) => (String(fila.autor_id) in nombres ? aMensajeChat.grupo(fila) : null),
        }}
        autor={(m) =>
          m.autorId === organizacionId ? (
            <span className="flex items-center gap-1.5">
              {organizacion} <Etiqueta>Asociación</Etiqueta>
            </span>
          ) : equipo.includes(m.autorId) ? (
            <span className="flex items-center gap-1.5">
              {nombres[m.autorId] ?? 'Alguien'} <Etiqueta>{organizacion}</Etiqueta>
            </span>
          ) : (
            (nombres[m.autorId] ?? 'Alguien')
          )
        }
        acciones={(m) =>
          m.autorId === yo ? null : soyDueno ? (
            <button
              type="button"
              onClick={async () => {
                const res = await ocultarMensajeGrupo(grupoId, Number(m.id), !m.oculto)
                if (res.error) setError(res.error)
                else router.refresh()
              }}
              aria-label={m.oculto ? 'Volver a mostrar' : 'Ocultar para el grupo'}
              title={m.oculto ? 'Volver a mostrar' : 'Ocultar para el grupo'}
              className={BOTON_ICONO}
            >
              {m.oculto ? <Eye className="size-4" /> : <EyeOff className="size-4" />}
            </button>
          ) : (
            <BotonReportar que="mensaje" pequeno enviar={(motivo, descripcion) => reportarMensajeGrupo(Number(m.id), motivo, descripcion)} />
          )
        }
        vacio="Todavía no ha escrito nadie. Puedes empezar tú: preséntate como quieras, sin contar nada que no te apetezca."
        placeholder="Escribe al grupo..."
        nota={
          <>
            {organizacion} y su equipo moderan este grupo. Aquí no hay profesionales. Si es urgente: <strong className="font-medium">112</strong>.
          </>
        }
      />
    </>
  )
}
