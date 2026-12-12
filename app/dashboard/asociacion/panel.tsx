'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { AREA, CAMPO } from '@/components/ui/campo'
import { ElegirTemas } from '@/components/elegir-temas'
import { LIMITES_ASOCIACION } from '@/lib/asociaciones'
import { actualizarFicha, enlaceEquipo, guardarRecursos, quitarDelEquipo } from './actions'
import { BotonConfirmar } from '@/components/boton-confirmar'
import { BotonCopiar } from '@/components/boton-copiar'
import { MensajeError, MensajeResultado } from '@/components/ui/mensaje-error'

type Ficha = { web: string; email: string; descripcion: string; temas: string[] }

export function EditarFicha({ temas, inicial }: { temas: { id: string; label: string }[]; inicial: Ficha }) {
  const router = useRouter()
  const [ficha, setFicha] = useState(inicial)
  const [guardando, setGuardando] = useState(false)
  const [aviso, setAviso] = useState<{ ok: boolean; texto: string } | null>(null)

  async function guardar(e: React.FormEvent) {
    e.preventDefault()
    setGuardando(true)
    setAviso(null)
    const res = await actualizarFicha(ficha)
    setGuardando(false)
    setAviso(res.error ? { ok: false, texto: res.error } : { ok: true, texto: 'Guardado.' })
    if (!res.error) router.refresh()
  }

  return (
    <form onSubmit={guardar} className="space-y-4 rounded-xl border border-border p-4">
      <label className="block space-y-1.5">
        <span className="text-sm font-medium">Correo de contacto</span>
        <input type="email" value={ficha.email} onChange={(e) => setFicha({ ...ficha, email: e.target.value })} className={CAMPO} required />
      </label>
      <label className="block space-y-1.5">
        <span className="text-sm font-medium">Web</span>
        <input value={ficha.web} onChange={(e) => setFicha({ ...ficha, web: e.target.value })} inputMode="url" className={CAMPO} />
      </label>
      <label className="block space-y-1.5">
        <span className="text-sm font-medium">Quiénes sois</span>
        <textarea
          value={ficha.descripcion}
          onChange={(e) => setFicha({ ...ficha, descripcion: e.target.value })}
          maxLength={LIMITES_ASOCIACION.descripcion}
          rows={4}
          className={AREA}
        />
      </label>
      <div className="space-y-1.5">
        <span className="text-sm font-medium">Temas</span>
        <ElegirTemas temas={temas} elegidos={ficha.temas} onChange={(t) => setFicha({ ...ficha, temas: t })} maximo={LIMITES_ASOCIACION.temas} />
      </div>
      <MensajeResultado ok={aviso?.ok ?? false}>{aviso?.texto}</MensajeResultado>
      <Button type="submit" disabled={guardando || ficha.temas.length === 0}>
        {guardando ? 'Guardando…' : 'Guardar la ficha'}
      </Button>
    </form>
  )
}

/**
 * El enlace para invitar al equipo. No se pinta en la página (sería leerlo de
 * la base en cada visita): se pide al pulsar, se copia y se puede renovar si
 * ha circulado de más.
 */
export function EnlaceEquipo() {
  const [enlace, setEnlace] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function pedir(renovar: boolean) {
    if (renovar && !window.confirm('El enlace anterior dejará de valer. ¿Seguir?')) return
    setOcupado(true)
    setError(null)
    const res = await enlaceEquipo(renovar)
    setOcupado(false)
    if (res.error || !res.codigo) {
      setError(res.error ?? 'No se pudo preparar el enlace.')
      return
    }
    setEnlace(`${window.location.origin}/dashboard/asociacion/unirse/${res.codigo}`)
  }

  return (
    <div className="space-y-3 rounded-xl border border-dashed border-border p-4 text-sm">
      <p className="font-medium">Invitar al equipo</p>
      <p className="text-xs leading-relaxed text-muted-foreground">
        Pasa este enlace solo a gente de la asociación. Cada persona entra con su propia cuenta de metoo (o se crea una) y
        acepta las condiciones antes de unirse.
      </p>
      {enlace ? (
        <div className="space-y-2">
          <input readOnly value={enlace} onFocus={(e) => e.currentTarget.select()} aria-label="Enlace de invitación" className={`${CAMPO} text-xs`} />
          <div className="flex flex-wrap gap-2">
            <BotonCopiar texto={enlace} />
            <Button size="sm" type="button" variant="outline" onClick={() => pedir(true)} disabled={ocupado} className="gap-1.5">
              <RefreshCw className="size-4" /> Cambiar el enlace
            </Button>
          </div>
        </div>
      ) : (
        <Button size="sm" type="button" onClick={() => pedir(false)} disabled={ocupado}>
          {ocupado ? 'Preparando…' : 'Ver el enlace de invitación'}
        </Button>
      )}
      <MensajeError pequeno>{error}</MensajeError>
    </div>
  )
}

export function QuitarDelEquipo({ perfilId, alias }: { perfilId: string; alias: string }) {
  return (
    <BotonConfirmar pregunta={`${alias} dejará de llevar vuestros grupos y saldrá de ellos. ¿Seguir?`} accion={() => quitarDelEquipo(perfilId)}>
      Quitar
    </BotonConfirmar>
  )
}

type Recurso = { titulo: string; url: string }

/**
 * Enlaces y teléfonos que salen en la ficha pública: una guía vuestra, un
 * teléfono de atención, un formulario. Hasta 10.
 */
export function EditarRecursos({ inicial }: { inicial: Recurso[] }) {
  const router = useRouter()
  const [recursos, setRecursos] = useState<Recurso[]>(inicial)
  const [guardando, setGuardando] = useState(false)
  const [aviso, setAviso] = useState<{ ok: boolean; texto: string } | null>(null)

  const cambiar = (i: number, campo: keyof Recurso, valor: string) =>
    setRecursos(recursos.map((r, j) => (j === i ? { ...r, [campo]: valor } : r)))

  async function guardar() {
    setGuardando(true)
    setAviso(null)
    const res = await guardarRecursos(recursos)
    setGuardando(false)
    setAviso(res.error ? { ok: false, texto: res.error } : { ok: true, texto: 'Guardado.' })
    if (!res.error) router.refresh()
  }

  return (
    <div className="space-y-3 rounded-xl border border-border p-4">
      {recursos.length === 0 && <p className="text-sm text-muted-foreground">Todavía no hay recursos.</p>}
      {recursos.map((r, i) => (
        <div key={i} className="flex flex-col gap-2 sm:flex-row">
          <input value={r.titulo} onChange={(e) => cambiar(i, 'titulo', e.target.value)} maxLength={100} placeholder="Teléfono de atención" aria-label={`Recurso ${i + 1}: título`} className={CAMPO} />
          <input value={r.url} onChange={(e) => cambiar(i, 'url', e.target.value)} placeholder="https://… o un teléfono" aria-label={`Recurso ${i + 1}: enlace o teléfono`} className={CAMPO} />
          <Button type="button" size="sm" variant="outline" onClick={() => setRecursos(recursos.filter((_, j) => j !== i))} aria-label={`Quitar el recurso ${i + 1}`}>
            Quitar
          </Button>
        </div>
      ))}
      <div className="flex flex-wrap gap-2">
        {recursos.length < 10 && (
          <Button type="button" size="sm" variant="outline" onClick={() => setRecursos([...recursos, { titulo: '', url: '' }])}>
            Añadir
          </Button>
        )}
        <Button type="button" size="sm" onClick={guardar} disabled={guardando}>
          {guardando ? 'Guardando…' : 'Guardar recursos'}
        </Button>
      </div>
      <MensajeResultado ok={aviso?.ok ?? false} pequeno>
        {aviso?.texto}
      </MensajeResultado>
    </div>
  )
}

/** Un botón para su web, listo para pegar: un enlace con estilos en línea, sin scripts. */
export function BotonParaWeb({ html }: { html: string }) {
  return (
    <div className="space-y-2">
      <textarea readOnly value={html} rows={3} onFocus={(e) => e.currentTarget.select()} aria-label="Código del botón" className={`${AREA} font-mono text-xs`} />
      <BotonCopiar texto={html} />
    </div>
  )
}
