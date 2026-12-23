'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { ImagePlus, Send, X } from 'lucide-react'
import { createPost, subirImagenPublicacion } from './actions'
import { MensajeError } from '@/components/ui/mensaje-error'

/** `asociacion`: puede añadir una imagen (las personas no: anonimato). */
export function PostComposer({ alias, asociacion = false }: { alias: string; asociacion?: boolean }) {
  const [content, setContent] = useState('')
  const [imagen, setImagen] = useState<string | null>(null)
  const [subiendo, setSubiendo] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [published, setPublished] = useState(false)

  const tags = content.match(/#([a-záéíóúüñA-ZÁÉÍÓÚÜÑ0-9_-]+)/g) ?? []

  async function handleSubmit() {
    if (!content.trim() || loading) return
    setLoading(true)
    setError(null)

    try {
      const result = await createPost(content, imagen)
      if (result.error) {
        setError(result.error)
        return
      }
      setContent('')
      setImagen(null)
      setPublished(true)
      setTimeout(() => setPublished(false), 3000)
    } catch {
      // El texto se queda en el campo para poder reintentarlo.
      setError('No se pudo publicar. Revisa tu conexión e inténtalo de nuevo.')
    } finally {
      setLoading(false)
    }
  }

  async function elegirImagen(e: React.ChangeEvent<HTMLInputElement>) {
    const archivo = e.target.files?.[0]
    e.target.value = ''
    if (!archivo) return
    setSubiendo(true)
    setError(null)
    const datos = new FormData()
    datos.set('imagen', archivo)
    try {
      const res = await subirImagenPublicacion(datos)
      if (res.error || !res.url) setError(res.error ?? 'No se pudo subir la imagen.')
      else setImagen(res.url)
    } catch {
      // Sin red la acción lanza: sin esto el botón se quedaba en «Subiendo…».
      setError('No se pudo subir la imagen. Revisa tu conexión e inténtalo de nuevo.')
    } finally {
      setSubiendo(false)
    }
  }

  return (
    <div className="rounded-xl border border-border p-4">
      <p className="mb-3 text-sm font-semibold">{alias}</p>
      <textarea
        value={content}
        onChange={(e) => setContent(e.target.value)}
        placeholder="¿Qué quieres compartir? Usa #hashtags para etiquetar tu momento..."
        maxLength={500}
        rows={3}
        className="w-full resize-none bg-transparent text-sm outline-none placeholder:text-muted-foreground"
      />
      {tags.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {tags.map((t, i) => (
            <span
              key={i}
              className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary"
            >
              {t}
            </span>
          ))}
        </div>
      )}
      {imagen && (
        <div className="relative mt-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={imagen} alt="" className="max-h-60 w-full rounded-lg border border-border object-cover" />
          <button
            type="button"
            onClick={() => setImagen(null)}
            aria-label="Quitar la imagen"
            className="absolute right-2 top-2 rounded-full bg-background/90 p-1 shadow"
          >
            <X className="size-4" />
          </button>
        </div>
      )}
      <div className="mt-3 flex items-center justify-between border-t border-border pt-3">
        <span className="flex items-center gap-3 text-xs text-muted-foreground">
          {content.length}/500
          {asociacion && !imagen && (
            <label className="inline-flex cursor-pointer items-center gap-1 rounded-md px-1.5 py-1 hover:bg-muted hover:text-foreground">
              <ImagePlus className="size-4" />
              {subiendo ? 'Subiendo…' : 'Imagen'}
              <input type="file" accept="image/png,image/jpeg,image/webp" onChange={elegirImagen} disabled={subiendo} className="sr-only" />
            </label>
          )}
        </span>
        <div className="flex items-center gap-2">
          <MensajeError pequeno>{error}</MensajeError>
          {published && <span className="text-xs text-green-600">¡Publicado!</span>}
          <Button
            size="sm"
            onClick={handleSubmit}
            disabled={!content.trim() || loading || subiendo}
            className="gap-1.5"
          >
            <Send className="size-3.5" />
            {loading ? 'Publicando...' : 'Publicar'}
          </Button>
        </div>
      </div>
    </div>
  )
}
