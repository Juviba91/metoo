'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Check, Plus, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { AREA, CAMPO } from '@/components/ui/campo'
import { MensajeError, MensajeResultado } from '@/components/ui/mensaje-error'
import { BotonConfirmar } from '@/components/boton-confirmar'
import { LIMITE_AVISO, porcentaje } from '@/lib/grupos'
import { cn } from '@/lib/utils'
import { cerrarEncuesta, crearEncuesta, fijarAviso, votarEncuesta } from '../../actions'

/** Fijar, cambiar o quitar el aviso. El correo es opcional y no lleva el texto. */
export function FijarAviso({ grupoId, actual }: { grupoId: string; actual: string }) {
  const router = useRouter()
  const [texto, setTexto] = useState(actual)
  const [correo, setCorreo] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const [aviso, setAviso] = useState<{ ok: boolean; texto: string } | null>(null)

  async function guardar(valor: string) {
    setOcupado(true)
    setAviso(null)
    const res = await fijarAviso(grupoId, valor, correo && valor.trim().length > 0)
    setOcupado(false)
    if (res.error) return setAviso({ ok: false, texto: res.error })
    setAviso({
      ok: true,
      texto: !valor.trim()
        ? 'Aviso quitado.'
        : correo
          ? `Fijado. Se ha avisado por correo a ${res.avisados ?? 0} ${res.avisados === 1 ? 'persona' : 'personas'}.`
          : 'Fijado.',
    })
    if (!valor.trim()) setTexto('')
    setCorreo(false)
    router.refresh()
  }

  return (
    <div className="mt-3 space-y-2 rounded-xl border border-dashed border-border p-4">
      <textarea
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        maxLength={LIMITE_AVISO}
        rows={3}
        placeholder="Por ejemplo: el jueves no habrá nadie del equipo; el lunes volvemos."
        aria-label="Texto del aviso"
        className={AREA}
      />
      <label className="flex cursor-pointer items-start gap-2 text-xs text-muted-foreground">
        <input type="checkbox" checked={correo} onChange={(e) => setCorreo(e.target.checked)} className="mt-0.5 size-4" />
        <span>Avisar por correo a los miembros (sin el texto: solo que hay un aviso). Una vez al día como mucho.</span>
      </label>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" onClick={() => guardar(texto)} disabled={ocupado || !texto.trim()}>
          {actual ? 'Cambiar el aviso' : 'Fijar el aviso'}
        </Button>
        {actual && (
          <Button size="sm" variant="outline" onClick={() => guardar('')} disabled={ocupado}>
            Quitarlo
          </Button>
        )}
      </div>
      <MensajeResultado ok={aviso?.ok ?? false} pequeno>
        {aviso?.texto}
      </MensajeResultado>
    </div>
  )
}

type DatosEncuesta = {
  id: string
  pregunta: string
  opciones: string[]
  votos: number[]
  total: number
  mi_voto: number | null
  cerrada: boolean
}

/**
 * Una encuesta: se vota con un toque y se puede cambiar el voto mientras esté
 * abierta. Los resultados se ven después de votar (o cerrada, o si la llevas),
 * para no empujar el voto.
 */
export function Encuesta({ grupoId, encuesta, soyDueno }: { grupoId: string; encuesta: DatosEncuesta; soyDueno: boolean }) {
  const router = useRouter()
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const verResultados = encuesta.mi_voto !== null || encuesta.cerrada || soyDueno

  async function votar(i: number) {
    setOcupado(true)
    setError(null)
    const res = await votarEncuesta(grupoId, encuesta.id, i)
    setOcupado(false)
    if (res.error) setError(res.error)
    else router.refresh()
  }

  return (
    <div className="space-y-3 rounded-xl border border-border p-4">
      <div className="flex items-start justify-between gap-3">
        <p className="font-medium">{encuesta.pregunta}</p>
        {encuesta.cerrada && <span className="shrink-0 text-xs text-muted-foreground">Cerrada</span>}
      </div>
      <ul className="space-y-2">
        {encuesta.opciones.map((o, i) => {
          const pct = porcentaje(encuesta.votos[i] ?? 0, encuesta.total)
          const mia = encuesta.mi_voto === i
          return (
            <li key={i}>
              <button
                type="button"
                disabled={ocupado || encuesta.cerrada || soyDueno}
                onClick={() => votar(i)}
                aria-pressed={mia}
                className={cn(
                  'relative w-full overflow-hidden rounded-lg border px-3 py-2 text-left text-sm transition-colors disabled:cursor-default',
                  mia ? 'border-primary' : 'border-border enabled:hover:bg-muted',
                )}
              >
                {verResultados && <span className="absolute inset-y-0 left-0 bg-primary/10" style={{ width: `${pct}%` }} aria-hidden />}
                <span className="relative flex items-center justify-between gap-3">
                  <span className="flex items-center gap-1.5">
                    {mia && <Check className="size-4 text-primary" />}
                    {o}
                  </span>
                  {verResultados && <span className="text-xs text-muted-foreground">{pct}%</span>}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
      <div className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
        <span>
          {encuesta.total} {encuesta.total === 1 ? 'voto' : 'votos'}
          {!encuesta.cerrada && encuesta.mi_voto !== null && ' · Puedes cambiar tu voto'}
        </span>
        {soyDueno && !encuesta.cerrada && (
          <BotonConfirmar pregunta="¿Cerrar la encuesta? Ya no se podrá votar." accion={() => cerrarEncuesta(grupoId, encuesta.id)}>
            Cerrar
          </BotonConfirmar>
        )}
      </div>
      <MensajeError pequeno>{error}</MensajeError>
    </div>
  )
}

/** Pregunta y de 2 a 6 respuestas cortas: nada de texto libre para contestar. */
export function NuevaEncuesta({ grupoId }: { grupoId: string }) {
  const router = useRouter()
  const [abierta, setAbierta] = useState(false)
  const [pregunta, setPregunta] = useState('')
  const [opciones, setOpciones] = useState(['', ''])
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!abierta) {
    return (
      <Button size="sm" variant="outline" onClick={() => setAbierta(true)} className="gap-1.5">
        <Plus className="size-4" /> Nueva encuesta
      </Button>
    )
  }

  async function crear(e: React.FormEvent) {
    e.preventDefault()
    setOcupado(true)
    setError(null)
    const res = await crearEncuesta(grupoId, pregunta, opciones)
    setOcupado(false)
    if (res.error) return setError(res.error)
    setPregunta('')
    setOpciones(['', ''])
    setAbierta(false)
    router.refresh()
  }

  return (
    <form onSubmit={crear} className="space-y-3 rounded-xl border border-dashed border-border p-4">
      <input value={pregunta} onChange={(e) => setPregunta(e.target.value)} maxLength={200} placeholder="La pregunta" aria-label="Pregunta" className={CAMPO} required />
      {opciones.map((o, i) => (
        <div key={i} className="flex gap-2">
          <input
            value={o}
            onChange={(e) => setOpciones(opciones.map((x, j) => (j === i ? e.target.value : x)))}
            maxLength={80}
            placeholder={`Respuesta ${i + 1}`}
            aria-label={`Respuesta ${i + 1}`}
            className={CAMPO}
          />
          {opciones.length > 2 && (
            <Button type="button" size="sm" variant="outline" onClick={() => setOpciones(opciones.filter((_, j) => j !== i))} aria-label={`Quitar la respuesta ${i + 1}`}>
              <X className="size-4" />
            </Button>
          )}
        </div>
      ))}
      {opciones.length < 6 && (
        <button type="button" onClick={() => setOpciones([...opciones, ''])} className="text-sm text-muted-foreground underline">
          Añadir otra respuesta
        </button>
      )}
      <MensajeError pequeno>{error}</MensajeError>
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={ocupado}>
          Publicar
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={() => setAbierta(false)}>
          Cancelar
        </Button>
      </div>
    </form>
  )
}
