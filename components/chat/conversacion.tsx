'use client'

import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Send } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { AvisoRiesgo } from '@/components/aviso-riesgo'
import { hayRiesgo } from '@/lib/riesgo'
import { claveDia, diaLargo, hora } from '@/lib/fechas'
import { fusionarMensajes, LIMITE_MENSAJE, ultimoAjeno, type MensajeChat } from '@/lib/mensajes'
import { useCanal, useSondeo, type Escucha } from './en-vivo'
import { MensajeError } from '@/components/ui/mensaje-error'

export type CanalChat = {
  nombre: string
  escuchas: Escucha[]
  /** Convierte la fila que llega en vivo en mensaje; null si hace falta pedirla al servidor. */
  aMensaje: (fila: Record<string, unknown>) => MensajeChat | null
}

type Envio = { error?: string; mensaje?: MensajeChat }
/** `siempre`: siguen a mano después del primer mensaje (respuestas guardadas). */
type Sugerencias = { titulo: string; frases: readonly string[]; siempre?: boolean }

/**
 * Una conversación, sea la que sea (uno a uno, equipo, admin o grupo). Todas
 * con el mismo algoritmo:
 *
 * 1. La lista es lo del servidor (las props, la verdad) fusionado con lo que
 *    llega en vivo y lo que acabas de enviar (`fusionarMensajes`). Nada de
 *    copiar las props a un estado: tras revalidar, se vería lo viejo.
 * 2. En vivo por Realtime, con reconexión, y un sondeo de respaldo.
 * 3. Al enviar, el mensaje sale al momento («Enviando…») y desaparece en
 *    cuanto llega el real; si falla, vuelve el texto al campo con el error.
 * 4. Marca leído al abrir y cada vez que llega algo de otra persona.
 * 5. El aviso de riesgo con los teléfonos, por lo que escribes o lo último que
 *    se ha escrito; se cierra y vuelve si llega otro.
 *
 * El campo de escribir es un componente aparte con su propio estado: así cada
 * letra que escribes no vuelve a pintar la lista entera (antes, cientos de
 * burbujas y de fechas formateadas por pulsación).
 */
export function Conversacion({
  yo,
  mensajes: base,
  enviar,
  alVer,
  canal,
  autor,
  acciones,
  vacio,
  cerrada,
  sugerencias,
  placeholder = 'Escribe un mensaje...',
  nota,
  limite = LIMITE_MENSAJE,
}: {
  yo: string
  mensajes: MensajeChat[]
  enviar: (texto: string) => Promise<Envio>
  alVer?: () => void
  canal?: CanalChat | null
  /** Quién escribe, encima de los mensajes ajenos (en los grupos). */
  autor?: (m: MensajeChat) => React.ReactNode
  /** Botones junto a la burbuja (ocultar, reportar). */
  acciones?: (m: MensajeChat) => React.ReactNode
  vacio: React.ReactNode
  /** Si la conversación no admite mensajes, esto va en lugar del campo. */
  cerrada?: React.ReactNode
  /** Frases para empezar, mientras no hayas escrito nada. */
  sugerencias?: Sugerencias
  placeholder?: string
  nota: React.ReactNode
  limite?: number
}) {
  const router = useRouter()
  const [extra, setExtra] = useState<MensajeChat[]>([])
  const mensajes = useMemo(() => fusionarMensajes(base, extra), [base, extra])

  // Lo que depende solo de los mensajes se calcula una vez por cambio, no por render.
  const filas = useMemo(
    () =>
      mensajes.map((m, i) => {
        const anterior = mensajes[i - 1]
        const nuevoDia = !anterior || claveDia(m.creadoEn) !== claveDia(anterior.creadoEn)
        return {
          m,
          dia: nuevoDia ? diaLargo(m.creadoEn) : null,
          hora: m.enviando ? 'Enviando…' : `${m.oculto ? 'Oculto para los demás · ' : ''}${hora(m.creadoEn)}`,
          primeroDeSuAutor: nuevoDia || anterior.autorId !== m.autorId,
        }
      }),
    [mensajes],
  )

  // En vivo, y el sondeo de respaldo.
  const enVivo = useCanal(canal?.nombre ?? null, canal?.escuchas ?? [], (fila) => {
    const m = canal?.aMensaje(fila)
    if (m) setExtra((e) => [...e.filter((x) => x.id !== m.id), m])
    else router.refresh()
  })
  useSondeo(enVivo)

  // Al fondo: de golpe al abrir, suave con lo que llega después.
  const fondo = useRef<HTMLDivElement>(null)
  const primera = useRef(true)
  useEffect(() => {
    fondo.current?.scrollIntoView({ behavior: primera.current ? 'instant' : 'smooth' })
    primera.current = false
  }, [mensajes.length])

  // Leído al abrir y con cada mensaje ajeno nuevo (no con los propios).
  const ajeno = ultimoAjeno(mensajes, yo)
  useEffect(() => {
    alVer?.()
    // `alVer` es una server action estable: solo importa cuándo llega algo nuevo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ajeno])

  // Riesgo en lo último que se ha escrito: lo de hace semanas ya no es el momento.
  const [riesgoVistoHasta, setRiesgoVistoHasta] = useState<string | null>(null)
  const conRiesgo = useMemo(() => mensajes.slice(-10).findLast((m) => hayRiesgo(m.contenido)) ?? null, [mensajes])
  const riesgo =
    conRiesgo && conRiesgo.id !== riesgoVistoHasta
      ? { quien: conRiesgo.autorId === yo ? ('yo' as const) : ('otra' as const), cerrar: () => setRiesgoVistoHasta(conRiesgo.id) }
      : null

  async function alEnviar(contenido: string): Promise<string | null> {
    const pendiente: MensajeChat = { id: `tmp-${Date.now()}`, autorId: yo, contenido, creadoEn: new Date().toISOString(), enviando: true }
    setExtra((x) => [...x, pendiente])
    try {
      const res = await enviar(contenido)
      if (res.error) throw new Error(res.error)
      if (res.mensaje) setExtra((x) => [...x, res.mensaje!])
      return null
    } catch (err) {
      // Red caída, acción que no responde o rechazo: el texto vuelve al campo.
      setExtra((x) => x.filter((m) => m.id !== pendiente.id))
      return err instanceof Error && err.message ? err.message : 'No se pudo enviar. Revisa tu conexión e inténtalo de nuevo.'
    }
  }

  const yaEscribi = mensajes.some((m) => m.autorId === yo)

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
        {filas.length === 0 ? (
          <div className="flex h-full items-center justify-center">
            <div className="w-full max-w-sm text-center text-sm leading-relaxed text-muted-foreground">{vacio}</div>
          </div>
        ) : (
          <div className="space-y-2">
            {filas.map(({ m, dia, hora: pie, primeroDeSuAutor }) => {
              const mio = m.autorId === yo
              const etiqueta = !mio && autor && primeroDeSuAutor ? autor(m) : null
              return (
                <Fragment key={m.id}>
                  {dia && (
                    <div className="my-3 flex items-center gap-3 text-xs text-muted-foreground">
                      <div className="h-px flex-1 bg-border" />
                      <span>{dia}</span>
                      <div className="h-px flex-1 bg-border" />
                    </div>
                  )}
                  <div className={`flex items-end gap-1 ${mio ? 'justify-end' : 'justify-start'}`}>
                    <div
                      className={`max-w-[75%] rounded-2xl px-4 py-2 text-sm transition-opacity ${
                        mio ? 'rounded-br-sm bg-burbuja text-burbuja-foreground' : 'rounded-bl-sm bg-muted text-foreground'
                      } ${m.enviando ? 'opacity-60' : m.oculto ? 'opacity-50' : ''}`}
                    >
                      {etiqueta && <div className="mb-0.5 text-xs font-semibold">{etiqueta}</div>}
                      <p className="whitespace-pre-line break-words">{m.contenido}</p>
                      <p className={`mt-0.5 text-xs ${mio ? 'text-burbuja-foreground/60' : 'text-muted-foreground'}`}>{pie}</p>
                    </div>
                    {!m.enviando && acciones?.(m)}
                  </div>
                </Fragment>
              )
            })}
          </div>
        )}
        <div ref={fondo} />
      </div>

      {cerrada ? (
        <div
          className="shrink-0 border-t border-border bg-background px-4 pt-5 text-center"
          style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 1.25rem)' }}
        >
          {cerrada}
        </div>
      ) : (
        <CampoMensaje
          alEnviar={alEnviar}
          riesgo={riesgo}
          sugerencias={yaEscribi && !sugerencias?.siempre ? undefined : sugerencias}
          placeholder={placeholder}
          nota={nota}
          limite={limite}
        />
      )}
    </div>
  )
}

/**
 * El campo de escribir de cualquier chat: crece con el texto hasta unas seis
 * líneas; Enter envía con teclado de ordenador y Mayús+Enter salta de línea
 * (en el móvil Enter es salto de línea); cuenta lo que queda al acercarse al
 * límite; y enseña el aviso de riesgo si lo que escribes lo pide.
 */
function CampoMensaje({
  alEnviar,
  riesgo,
  sugerencias,
  placeholder,
  nota,
  limite,
}: {
  /** Devuelve el error, o null si salió bien. */
  alEnviar: (texto: string) => Promise<string | null>
  riesgo: { quien: 'yo' | 'otra'; cerrar: () => void } | null
  sugerencias?: Sugerencias
  placeholder: string
  nota: React.ReactNode
  limite: number
}) {
  const [texto, setTexto] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const entrada = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    const el = entrada.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`
  }, [texto])

  async function enviar(e?: React.FormEvent) {
    e?.preventDefault()
    const contenido = texto.trim()
    if (!contenido || enviando) return
    setEnviando(true)
    setError(null)
    setTexto('')
    const fallo = await alEnviar(contenido)
    if (fallo) {
      setTexto(contenido)
      setError(fallo)
    } else entrada.current?.focus()
    setEnviando(false)
  }

  // Lo que escribes manda sobre lo ya escrito: si eres tú, te habla a ti.
  // Se calcula aquí, en el navegador: el texto no va a ningún sitio para esto.
  const quien = hayRiesgo(texto) ? 'yo' : riesgo?.quien

  return (
    <form onSubmit={enviar} className="pb-safe flex shrink-0 flex-col gap-2 border-t border-border bg-background px-4 pt-3">
      <MensajeError pequeno>{error}</MensajeError>
      {quien && <AvisoRiesgo quien={quien} onCerrar={riesgo?.cerrar} />}
      {sugerencias && !texto && (
        <div>
          <p className="mb-1.5 text-xs text-muted-foreground">{sugerencias.titulo}</p>
          <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
            {sugerencias.frases.map((frase) => (
              <button
                key={frase}
                type="button"
                onClick={() => {
                  setTexto(frase)
                  entrada.current?.focus()
                }}
                className="line-clamp-3 w-60 shrink-0 rounded-xl border border-border px-3 py-2 text-left text-xs leading-snug text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                {frase}
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="flex items-end gap-2">
        <div className="relative flex-1">
          <textarea
            ref={entrada}
            rows={1}
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && window.matchMedia('(pointer: fine)').matches) {
                e.preventDefault()
                void enviar()
              }
            }}
            placeholder={placeholder}
            maxLength={limite}
            autoComplete="off"
            aria-label="Mensaje"
            className="block max-h-40 w-full resize-none rounded-3xl border border-border bg-muted/40 px-4 py-3 text-sm leading-snug outline-none focus:border-ring focus:ring-2 focus:ring-ring/20"
          />
          {texto.length > limite - 500 && (
            <span
              className={`absolute bottom-1 right-4 text-[10px] tabular-nums ${texto.length > limite - 100 ? 'text-destructive' : 'text-muted-foreground'}`}
            >
              {limite - texto.length}
            </span>
          )}
        </div>
        <Button type="submit" size="icon" disabled={enviando || !texto.trim()} className="size-11 shrink-0 rounded-full" aria-label="Enviar">
          <Send className="size-4" />
        </Button>
      </div>
      <p className="text-balance pb-1 text-center text-xs leading-snug text-muted-foreground">{nota}</p>
    </form>
  )
}
