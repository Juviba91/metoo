'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { EyeOff, Eye, Flag, Send } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { AvisoRiesgo } from '@/components/aviso-riesgo'
import { hayRiesgo } from '@/lib/riesgo'
import { LIMITE_MENSAJE_GRUPO, MOTIVOS_REPORTE_GRUPO } from '@/lib/grupos'
import { ocultarMensajeGrupo, reportarMensajeGrupo } from '@/app/dashboard/grupos/actions'

export type MensajeGrupoVista = {
  id: number
  autor_id: string
  alias: string
  contenido: string
  creado_en: string
  oculto: boolean
}

const FORMATO_HORA = new Intl.DateTimeFormat('es-ES', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Madrid' })
const FORMATO_DIA = new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Europe/Madrid' })

function dia(iso: string) {
  const t = FORMATO_DIA.format(new Date(iso))
  return t.charAt(0).toUpperCase() + t.slice(1)
}

const INACTIVIDAD_MAX_MS = 5 * 60_000

/**
 * El chat de un grupo: como el del equipo (burbujas, Enter envía en el
 * ordenador, crece con el texto, en vivo con sondeo de respaldo), pero con
 * varias personas: cada mensaje ajeno lleva el alias de quien lo escribe, y
 * los de la organización su nombre y una etiqueta.
 *
 * La organización ve también lo que ha ocultado (atenuado) y puede ocultar o
 * volver a mostrar cualquier mensaje. Los demás pueden reportar lo ajeno.
 */
export function ChatGrupo({
  grupoId,
  yo,
  soyDueno,
  organizacionId,
  organizacion,
  mensajes,
  enviar,
  alVer,
}: {
  grupoId: string
  yo: string
  soyDueno: boolean
  organizacionId: string
  organizacion: string
  mensajes: MensajeGrupoVista[]
  enviar: (grupoId: string, contenido: string) => Promise<{ success?: boolean; error?: string }>
  alVer: (grupoId: string) => Promise<void>
}) {
  const router = useRouter()
  const [pendientes, setPendientes] = useState<MensajeGrupoVista[]>([])
  const ultimos = mensajes.slice(-5)
  const lista = [
    ...mensajes,
    ...pendientes.filter((p) => !ultimos.some((m) => m.autor_id === p.autor_id && m.contenido === p.contenido)),
  ]

  const [texto, setTexto] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [reportando, setReportando] = useState<number | null>(null)
  const fondo = useRef<HTMLDivElement>(null)
  const entrada = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    fondo.current?.scrollIntoView({ behavior: 'instant' })
  }, [lista.length])

  // El campo crece con el texto hasta unas seis líneas; luego hace scroll.
  useEffect(() => {
    const el = entrada.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`
  }, [texto])

  // Marcar leído al abrir y cada vez que llega algo de otra persona.
  const ultimoAjeno = [...mensajes].reverse().find((m) => m.autor_id !== yo)?.id
  useEffect(() => {
    void alVer(grupoId)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ultimoAjeno, grupoId])

  // Aviso de riesgo: lo que escribes o los últimos mensajes. Se cierra, y
  // vuelve si llega otro.
  const [riesgoVistoHasta, setRiesgoVistoHasta] = useState(-1)
  const ultimoConRiesgo = mensajes.findLastIndex((m, i) => i >= mensajes.length - 10 && hayRiesgo(m.contenido))
  const riesgoEnMensajes = ultimoConRiesgo > riesgoVistoHasta
  const riesgoMio = hayRiesgo(texto) || (riesgoEnMensajes && mensajes[ultimoConRiesgo].autor_id === yo)
  const riesgoAjeno = riesgoEnMensajes && mensajes[ultimoConRiesgo].autor_id !== yo

  // En vivo: cada mensaje nuevo del grupo repinta la conversación.
  const [enVivo, setEnVivo] = useState(false)
  useEffect(() => {
    const supabase = createClient()
    let activo = true
    let canal: ReturnType<typeof supabase.channel> | null = null

    function suscribir() {
      if (!activo) return
      canal = supabase
        .channel(`grupo-${grupoId}`)
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'grupo_mensajes', filter: `grupo_id=eq.${grupoId}` },
          () => router.refresh(),
        )
        .subscribe((estado) => {
          if (!activo) return
          setEnVivo(estado === 'SUBSCRIBED')
          if (estado === 'CHANNEL_ERROR' || estado === 'TIMED_OUT') {
            setTimeout(() => {
              if (canal) supabase.removeChannel(canal)
              suscribir()
            }, 3000)
          }
        })
    }

    suscribir()
    return () => {
      activo = false
      if (canal) supabase.removeChannel(canal)
    }
  }, [grupoId, router])

  // Sondeo de respaldo: cada 8 s sin conexión en vivo, cada minuto con ella, y
  // nada si nadie toca la pestaña en 5 minutos.
  const ultimaActividad = useRef(0)
  useEffect(() => {
    const cada = enVivo ? 60_000 : 8000
    ultimaActividad.current = Date.now()
    const tocar = () => {
      ultimaActividad.current = Date.now()
    }
    window.addEventListener('pointerdown', tocar)
    window.addEventListener('keydown', tocar)
    const id = setInterval(() => {
      if (document.visibilityState === 'visible' && Date.now() - ultimaActividad.current < INACTIVIDAD_MAX_MS) {
        router.refresh()
      }
    }, cada)
    return () => {
      clearInterval(id)
      window.removeEventListener('pointerdown', tocar)
      window.removeEventListener('keydown', tocar)
    }
  }, [router, enVivo])

  async function alEnviar(e?: React.FormEvent) {
    e?.preventDefault()
    const contenido = texto.trim()
    if (!contenido || enviando) return
    setEnviando(true)
    setError(null)
    try {
      const res = await enviar(grupoId, contenido)
      if (res.error) {
        setError(res.error)
        return
      }
      setPendientes((p) => [
        ...p,
        { id: -Date.now(), autor_id: yo, alias: '', contenido, creado_en: new Date().toISOString(), oculto: false },
      ])
      setTexto('')
      entrada.current?.focus()
    } catch {
      setError('No se pudo enviar. Revisa tu conexión e inténtalo de nuevo.')
    } finally {
      setEnviando(false)
    }
  }

  async function alternarOculto(m: MensajeGrupoVista) {
    const res = await ocultarMensajeGrupo(grupoId, m.id, !m.oculto)
    if (res.error) setError(res.error)
    else router.refresh()
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
        {lista.length === 0 ? (
          <p className="mx-auto mt-8 max-w-sm text-center text-sm leading-relaxed text-muted-foreground">
            Todavía no ha escrito nadie. Puedes empezar tú: preséntate como quieras, sin contar nada que no te apetezca.
          </p>
        ) : (
          <div className="space-y-2">
            {lista.map((m, i) => {
              const d = dia(m.creado_en)
              const separador = i === 0 || d !== dia(lista[i - 1].creado_en)
              const mio = m.autor_id === yo
              const deLaOrg = m.autor_id === organizacionId
              const mismoAutorQueAntes = i > 0 && !separador && lista[i - 1].autor_id === m.autor_id
              return (
                <div key={m.id}>
                  {separador && (
                    <div className="my-3 flex items-center gap-3 text-xs text-muted-foreground">
                      <div className="h-px flex-1 bg-border" />
                      <span>{d}</span>
                      <div className="h-px flex-1 bg-border" />
                    </div>
                  )}
                  <div className={`group flex items-end gap-1 ${mio ? 'justify-end' : 'justify-start'}`}>
                    <div
                      className={`max-w-[75%] rounded-2xl px-4 py-2 text-sm ${
                        mio ? 'rounded-br-sm bg-burbuja text-burbuja-foreground' : 'rounded-bl-sm bg-muted text-foreground'
                      } ${m.oculto ? 'opacity-50' : ''}`}
                    >
                      {!mio && !mismoAutorQueAntes && (
                        <p className="mb-0.5 flex items-center gap-1.5 text-xs font-semibold">
                          {deLaOrg ? organizacion : m.alias}
                          {deLaOrg && (
                            <span className="rounded-full bg-primary px-1.5 py-px text-[10px] font-medium text-primary-foreground">
                              Organización
                            </span>
                          )}
                        </p>
                      )}
                      <p className="whitespace-pre-line break-words">{m.contenido}</p>
                      <p
                        className={`mt-0.5 text-xs ${mio ? 'text-burbuja-foreground/60' : 'text-muted-foreground'}`}
                        suppressHydrationWarning
                      >
                        {m.oculto && 'Oculto para el grupo · '}
                        {FORMATO_HORA.format(new Date(m.creado_en))}
                      </p>
                    </div>
                    {m.id > 0 && soyDueno && !mio && (
                      <button
                        type="button"
                        onClick={() => alternarOculto(m)}
                        aria-label={m.oculto ? 'Volver a mostrar' : 'Ocultar para el grupo'}
                        title={m.oculto ? 'Volver a mostrar' : 'Ocultar para el grupo'}
                        className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                      >
                        {m.oculto ? <Eye className="size-4" /> : <EyeOff className="size-4" />}
                      </button>
                    )}
                    {m.id > 0 && !soyDueno && !mio && (
                      <button
                        type="button"
                        onClick={() => setReportando(reportando === m.id ? null : m.id)}
                        aria-label="Reportar mensaje"
                        title="Reportar mensaje"
                        className="rounded-lg p-1.5 text-muted-foreground opacity-60 hover:bg-muted hover:text-destructive hover:opacity-100"
                      >
                        <Flag className="size-3.5" />
                      </button>
                    )}
                  </div>
                  {reportando === m.id && <FormularioReporte mensajeId={m.id} alTerminar={() => setReportando(null)} />}
                </div>
              )
            })}
          </div>
        )}
        <div ref={fondo} />
      </div>

      <form onSubmit={alEnviar} className="pb-safe flex shrink-0 flex-col gap-2 border-t border-border bg-background px-4 pt-3">
        {(riesgoMio || riesgoAjeno) && (
          <AvisoRiesgo quien={riesgoMio ? 'yo' : 'otra'} onCerrar={() => setRiesgoVistoHasta(ultimoConRiesgo)} />
        )}
        {error && (
          <p role="alert" className="text-xs text-destructive">
            {error}
          </p>
        )}
        <div className="flex items-end gap-2">
          <textarea
            ref={entrada}
            rows={1}
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && window.matchMedia('(pointer: fine)').matches) {
                e.preventDefault()
                void alEnviar()
              }
            }}
            placeholder="Escribe al grupo..."
            maxLength={LIMITE_MENSAJE_GRUPO}
            autoComplete="off"
            aria-label="Mensaje para el grupo"
            className="block max-h-40 w-full flex-1 resize-none rounded-3xl border border-border bg-muted/40 px-4 py-3 text-sm leading-snug outline-none focus:border-ring focus:ring-2 focus:ring-ring/20"
          />
          <Button type="submit" size="icon" disabled={enviando || !texto.trim()} className="size-11 shrink-0 rounded-full" aria-label="Enviar">
            <Send className="size-4" />
          </Button>
        </div>
        <p className="text-balance pb-1 text-center text-xs leading-snug text-muted-foreground">
          {organizacion} modera este grupo. Aquí no hay profesionales. Si es urgente:{' '}
          <strong className="font-medium">112</strong>.
        </p>
      </form>
    </div>
  )
}

function FormularioReporte({ mensajeId, alTerminar }: { mensajeId: number; alTerminar: () => void }) {
  const [motivo, setMotivo] = useState('')
  const [detalle, setDetalle] = useState('')
  const [estado, setEstado] = useState<'editando' | 'enviando' | 'hecho'>('editando')
  const [error, setError] = useState<string | null>(null)

  async function enviar(e: React.FormEvent) {
    e.preventDefault()
    setEstado('enviando')
    const res = await reportarMensajeGrupo(mensajeId, motivo, detalle)
    if (res.error) {
      setError(res.error)
      setEstado('editando')
      return
    }
    setEstado('hecho')
    setTimeout(alTerminar, 2500)
  }

  if (estado === 'hecho') {
    return <p className="my-2 text-center text-xs text-muted-foreground">Gracias. La organización y el equipo de metoo lo revisarán.</p>
  }

  return (
    <form onSubmit={enviar} className="my-2 space-y-2 rounded-xl border border-border p-3 text-sm">
      <p className="font-medium">¿Por qué lo reportas?</p>
      <select
        value={motivo}
        onChange={(e) => setMotivo(e.target.value)}
        aria-label="Motivo del reporte"
        className="w-full rounded-lg border border-border bg-background px-3 py-2"
      >
        <option value="">Elige un motivo</option>
        {MOTIVOS_REPORTE_GRUPO.map((m) => (
          <option key={m} value={m}>
            {m}
          </option>
        ))}
      </select>
      <textarea
        value={detalle}
        onChange={(e) => setDetalle(e.target.value)}
        maxLength={500}
        rows={2}
        placeholder="Si quieres, cuéntanos algo más (opcional)"
        className="w-full resize-none rounded-lg border border-border bg-background px-3 py-2"
      />
      {error && <p className="text-xs text-destructive">{error}</p>}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" size="sm" onClick={alTerminar}>
          Cancelar
        </Button>
        <Button type="submit" size="sm" disabled={!motivo || estado === 'enviando'}>
          Reportar
        </Button>
      </div>
    </form>
  )
}
