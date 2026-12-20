'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { AREA, CAMPO } from '@/components/ui/campo'
import { ElegirTemas } from '@/components/elegir-temas'
import { LIMITES_ASOCIACION, MAX_RESPUESTAS_GUARDADAS, RESPUESTAS } from '@/lib/asociaciones'
import { actualizarFicha, actualizarFichaExtra, guardarRecursos, guardarRespuestas, quitarLogo, subirLogo } from './actions'
import { MODALIDADES, PROVINCIAS } from '@/lib/provincias'
import { LogoAsociacion } from '@/components/logo-asociacion'
import { BotonCopiar } from '@/components/boton-copiar'
import { MensajeResultado } from '@/components/ui/mensaje-error'

type Ficha = { web: string; email: string; descripcion: string; temas: string[]; provincia: string; modalidad: string }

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
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block space-y-1.5">
          <span className="text-sm font-medium">Provincia</span>
          <select value={ficha.provincia} onChange={(e) => setFicha({ ...ficha, provincia: e.target.value })} className={CAMPO}>
            <option value="">Sin indicar</option>
            {PROVINCIAS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </label>
        <label className="block space-y-1.5">
          <span className="text-sm font-medium">Cómo acompañáis</span>
          <select value={ficha.modalidad} onChange={(e) => setFicha({ ...ficha, modalidad: e.target.value })} className={CAMPO}>
            <option value="">Sin indicar</option>
            {Object.entries(MODALIDADES).map(([v, texto]) => (
              <option key={v} value={v}>
                {texto}
              </option>
            ))}
          </select>
        </label>
      </div>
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

/** El logo de la ficha: subir uno nuevo (sustituye al anterior) o quitarlo. */
export function EditarLogo({ nombre, url }: { nombre: string; url: string | null }) {
  const router = useRouter()
  const [subiendo, setSubiendo] = useState(false)
  const [aviso, setAviso] = useState<{ ok: boolean; texto: string } | null>(null)

  async function subir(e: React.ChangeEvent<HTMLInputElement>) {
    const archivo = e.target.files?.[0]
    if (!archivo) return
    setSubiendo(true)
    setAviso(null)
    const datos = new FormData()
    datos.set('logo', archivo)
    const res = await subirLogo(datos)
    setSubiendo(false)
    e.target.value = ''
    setAviso(res.error ? { ok: false, texto: res.error } : { ok: true, texto: 'Logo actualizado.' })
    if (!res.error) router.refresh()
  }

  async function quitar() {
    setSubiendo(true)
    const res = await quitarLogo()
    setSubiendo(false)
    setAviso(res.error ? { ok: false, texto: res.error } : { ok: true, texto: 'Logo quitado.' })
    if (!res.error) router.refresh()
  }

  return (
    <div className="flex flex-wrap items-center gap-4 rounded-xl border border-border p-4">
      <LogoAsociacion nombre={nombre} url={url} tamano={64} />
      <div className="flex-1 space-y-2">
        <p className="text-xs text-muted-foreground">PNG, JPG o WebP, hasta 1 MB. Mejor cuadrado.</p>
        <div className="flex flex-wrap gap-2">
          <label className="inline-flex cursor-pointer items-center rounded-lg border border-border px-3 py-1.5 text-sm font-medium hover:bg-muted">
            {subiendo ? 'Subiendo…' : url ? 'Cambiar logo' : 'Subir logo'}
            <input type="file" accept="image/png,image/jpeg,image/webp" onChange={subir} disabled={subiendo} className="sr-only" />
          </label>
          {url && (
            <Button type="button" variant="ghost" size="sm" onClick={quitar} disabled={subiendo}>
              Quitar
            </Button>
          )}
        </div>
        <MensajeResultado ok={aviso?.ok ?? false}>{aviso?.texto}</MensajeResultado>
      </div>
    </div>
  )
}

type Extra = { buscaVoluntarios: boolean; urlColabora: string; respuesta: string }

/**
 * Lo que convierte la ficha en algo útil para la asociación: pedir voluntarios
 * (sale en Inicio a quien acompaña en sus temas), un botón para colaborar y
 * cuánto tarda en responder (de opción cerrada).
 */
export function EditarFichaExtra({ inicial }: { inicial: Extra }) {
  const router = useRouter()
  const [extra, setExtra] = useState(inicial)
  const [guardando, setGuardando] = useState(false)
  const [aviso, setAviso] = useState<{ ok: boolean; texto: string } | null>(null)

  async function guardar(e: React.FormEvent) {
    e.preventDefault()
    setGuardando(true)
    setAviso(null)
    const res = await actualizarFichaExtra(extra)
    setGuardando(false)
    setAviso(res.error ? { ok: false, texto: res.error } : { ok: true, texto: 'Guardado.' })
    if (!res.error) router.refresh()
  }

  return (
    <form onSubmit={guardar} className="space-y-4 rounded-xl border border-border p-4">
      <label className="flex items-start gap-3">
        <input
          type="checkbox"
          checked={extra.buscaVoluntarios}
          onChange={(e) => setExtra({ ...extra, buscaVoluntarios: e.target.checked })}
          className="mt-1 size-4"
        />
        <span>
          <span className="block text-sm font-medium">Buscamos voluntarios</span>
          <span className="block text-xs text-muted-foreground">
            Lo verá en Inicio quien acompaña en vuestros temas, con un enlace a vuestra ficha.
          </span>
        </span>
      </label>
      <label className="block space-y-1.5">
        <span className="text-sm font-medium">Enlace para colaborar</span>
        <span className="block text-xs text-muted-foreground">Hazte socio, dona, voluntariado… Sale como botón «Colabora» en la ficha.</span>
        <input
          value={extra.urlColabora}
          onChange={(e) => setExtra({ ...extra, urlColabora: e.target.value })}
          inputMode="url"
          placeholder="https://…"
          className={CAMPO}
        />
      </label>
      <label className="block space-y-1.5">
        <span className="text-sm font-medium">Cuánto tardáis en responder</span>
        <select value={extra.respuesta} onChange={(e) => setExtra({ ...extra, respuesta: e.target.value })} className={CAMPO}>
          <option value="">Sin indicar</option>
          {Object.entries(RESPUESTAS).map(([v, texto]) => (
            <option key={v} value={v}>
              {texto}
            </option>
          ))}
        </select>
      </label>
      <MensajeResultado ok={aviso?.ok ?? false}>{aviso?.texto}</MensajeResultado>
      <Button type="submit" disabled={guardando}>
        {guardando ? 'Guardando…' : 'Guardar'}
      </Button>
    </form>
  )
}

/**
 * Respuestas guardadas: salen como sugerencias al contestar un mensaje, para
 * no escribir lo mismo cada vez. Solo las ve la asociación.
 */
export function EditarRespuestas({ inicial }: { inicial: string[] }) {
  const router = useRouter()
  const [textos, setTextos] = useState<string[]>(() =>
    Array.from({ length: MAX_RESPUESTAS_GUARDADAS }, (_, i) => inicial[i] ?? ''),
  )
  const [guardando, setGuardando] = useState(false)
  const [aviso, setAviso] = useState<{ ok: boolean; texto: string } | null>(null)

  async function guardar() {
    setGuardando(true)
    setAviso(null)
    const res = await guardarRespuestas(textos)
    setGuardando(false)
    setAviso(res.error ? { ok: false, texto: res.error } : { ok: true, texto: 'Guardadas.' })
    if (!res.error) router.refresh()
  }

  return (
    <div className="space-y-3 rounded-xl border border-border p-4">
      {textos.map((t, i) => (
        <textarea
          key={i}
          value={t}
          onChange={(e) => setTextos(textos.map((x, j) => (j === i ? e.target.value : x)))}
          maxLength={500}
          rows={2}
          placeholder={i === 0 ? 'Gracias por escribirnos. Te respondemos en cuanto podamos…' : `Respuesta ${i + 1}`}
          aria-label={`Respuesta guardada ${i + 1}`}
          className={AREA}
        />
      ))}
      <Button type="button" size="sm" onClick={guardar} disabled={guardando}>
        {guardando ? 'Guardando…' : 'Guardar respuestas'}
      </Button>
      <MensajeResultado ok={aviso?.ok ?? false} pequeno>
        {aviso?.texto}
      </MensajeResultado>
    </div>
  )
}
