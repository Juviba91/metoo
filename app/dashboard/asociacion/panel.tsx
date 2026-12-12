'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Check, Copy, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { AREA, CAMPO } from '@/components/ui/campo'
import { ElegirTemas } from '@/components/elegir-temas'
import { LIMITES_ASOCIACION } from '@/lib/asociaciones'
import { actualizarFicha, enlaceEquipo, quitarDelEquipo } from './actions'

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
      {aviso && (
        <p role={aviso.ok ? 'status' : 'alert'} className={aviso.ok ? 'text-sm text-muted-foreground' : 'text-sm text-destructive'}>
          {aviso.texto}
        </p>
      )}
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
  const [copiado, setCopiado] = useState(false)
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
    setCopiado(false)
  }

  async function copiar() {
    if (!enlace) return
    try {
      await navigator.clipboard.writeText(enlace)
      setCopiado(true)
    } catch {
      setCopiado(false)
    }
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
            <Button size="sm" type="button" onClick={copiar} className="gap-1.5">
              {copiado ? <Check className="size-4" /> : <Copy className="size-4" />} {copiado ? 'Copiado' : 'Copiar'}
            </Button>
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
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  )
}

export function QuitarDelEquipo({ perfilId, alias }: { perfilId: string; alias: string }) {
  const router = useRouter()
  const [ocupado, setOcupado] = useState(false)

  async function quitar() {
    if (!window.confirm(`${alias} dejará de llevar vuestros grupos y saldrá de ellos. ¿Seguir?`)) return
    setOcupado(true)
    const res = await quitarDelEquipo(perfilId)
    setOcupado(false)
    if (res.error) window.alert(res.error)
    else router.refresh()
  }

  return (
    <Button size="sm" variant="outline" onClick={quitar} disabled={ocupado}>
      Quitar
    </Button>
  )
}
