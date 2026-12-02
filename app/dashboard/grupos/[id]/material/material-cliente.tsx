'use client'

import { useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { LIMITE_TITULO_MATERIAL } from '@/lib/grupos'
import { borrarMaterial, revisarMaterial, subirMaterial } from '../../actions'

const CAMPO =
  'w-full rounded-lg border border-border bg-background px-4 py-3 text-sm outline-none focus:border-ring focus:ring-2 focus:ring-ring/20'

export function SubirMaterial({ grupoId, soyDueno, organizacion }: { grupoId: string; soyDueno: boolean; organizacion: string }) {
  const router = useRouter()
  const form = useRef<HTMLFormElement>(null)
  const [tipo, setTipo] = useState<'enlace' | 'archivo'>('enlace')
  const [enviando, setEnviando] = useState(false)
  const [aviso, setAviso] = useState<{ ok: boolean; texto: string } | null>(null)

  async function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setEnviando(true)
    setAviso(null)
    const datos = new FormData(e.currentTarget)
    datos.set('grupoId', grupoId)
    if (tipo === 'enlace') datos.delete('archivo')
    else datos.delete('url')
    const res = await subirMaterial(datos)
    setEnviando(false)
    if (res.error) {
      setAviso({ ok: false, texto: res.error })
      return
    }
    form.current?.reset()
    setAviso({
      ok: true,
      texto: soyDueno ? 'Publicado.' : `Enviado. Lo verá el grupo cuando ${organizacion} lo apruebe.`,
    })
    router.refresh()
  }

  return (
    <section className="rounded-xl border border-border p-4">
      <h2 className="mb-1 font-semibold">Compartir algo</h2>
      <p className="mb-4 text-xs text-muted-foreground">
        {soyDueno ? 'Lo que subas sale publicado al momento.' : `Lo revisa ${organizacion} antes de que lo vea el grupo.`}
      </p>
      <form ref={form} onSubmit={enviar} className="space-y-3">
        <input name="titulo" maxLength={LIMITE_TITULO_MATERIAL} placeholder="Título" required className={CAMPO} aria-label="Título" />
        <div className="flex gap-2 text-sm" role="radiogroup" aria-label="Tipo de material">
          {(['enlace', 'archivo'] as const).map((t) => (
            <button
              key={t}
              type="button"
              role="radio"
              aria-checked={tipo === t}
              onClick={() => setTipo(t)}
              className={`rounded-full border px-3 py-1 ${tipo === t ? 'border-primary bg-primary/10 text-foreground' : 'border-border text-muted-foreground'}`}
            >
              {t === 'enlace' ? 'Un enlace' : 'Un archivo'}
            </button>
          ))}
        </div>
        {tipo === 'enlace' ? (
          <input name="url" type="url" placeholder="https://…" required className={CAMPO} aria-label="Enlace" />
        ) : (
          <div className="space-y-1">
            <input
              name="archivo"
              type="file"
              accept="application/pdf,image/png,image/jpeg"
              required
              aria-label="Archivo"
              className="block w-full text-sm file:mr-3 file:rounded-full file:border file:border-border file:bg-background file:px-3 file:py-1.5 file:text-sm"
            />
            <p className="text-xs text-muted-foreground">PDF o imagen, hasta 4 MB.</p>
          </div>
        )}
        {aviso && (
          <p role={aviso.ok ? 'status' : 'alert'} className={`text-sm ${aviso.ok ? 'text-muted-foreground' : 'text-destructive'}`}>
            {aviso.texto}
          </p>
        )}
        <Button type="submit" disabled={enviando}>
          {enviando ? 'Subiendo…' : soyDueno ? 'Publicar' : 'Enviar para revisar'}
        </Button>
      </form>
    </section>
  )
}

export function AccionesMaterial({
  grupoId,
  materialId,
  pendiente,
  puedeRevisar,
  puedeBorrar,
}: {
  grupoId: string
  materialId: string
  pendiente: boolean
  puedeRevisar: boolean
  puedeBorrar: boolean
}) {
  const router = useRouter()
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function hacer(accion: () => Promise<{ error?: string }>) {
    setOcupado(true)
    setError(null)
    const res = await accion()
    setOcupado(false)
    if (res.error) setError(res.error)
    else router.refresh()
  }

  if (!puedeBorrar && !(pendiente && puedeRevisar)) return null

  return (
    <div className="mt-3 flex flex-wrap items-center gap-2">
      {pendiente && puedeRevisar && (
        <Button size="sm" disabled={ocupado} onClick={() => hacer(() => revisarMaterial(grupoId, materialId, true))}>
          Publicar
        </Button>
      )}
      {puedeBorrar && (
        <Button
          size="sm"
          variant="outline"
          disabled={ocupado}
          onClick={() => {
            if (window.confirm(pendiente && puedeRevisar ? '¿Rechazarlo? Se borra.' : '¿Quitarlo del grupo? Se borra.')) {
              void hacer(() => (puedeRevisar ? revisarMaterial(grupoId, materialId, false) : borrarMaterial(grupoId, materialId)))
            }
          }}
        >
          {pendiente && puedeRevisar ? 'Rechazar' : 'Quitar'}
        </Button>
      )}
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  )
}
