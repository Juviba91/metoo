'use client'

import { useMemo, useState } from 'react'
import { Check } from 'lucide-react'
import { cn } from '@/lib/utils'
import { sinTildes } from '@/lib/slug'
import { CAMPO } from '@/components/ui/campo'

/**
 * Elegir varios temas de los que ya existen, con un buscador. Lo usan el alta y
 * la ficha de una asociación. Los elegidos salen siempre arriba, aunque el
 * buscador no los encuentre, para poder quitarlos.
 */
export function ElegirTemas({
  temas,
  elegidos,
  onChange,
  maximo,
}: {
  temas: { id: string; label: string }[]
  elegidos: string[]
  onChange: (ids: string[]) => void
  maximo: number
}) {
  const [busca, setBusca] = useState('')
  const lleno = elegidos.length >= maximo

  const visibles = useMemo(() => {
    const q = sinTildes(busca.trim().toLowerCase())
    const sel = new Set(elegidos)
    const encontrados = temas.filter((t) => !sel.has(t.id) && (!q || sinTildes(t.label.toLowerCase()).includes(q)))
    return [...temas.filter((t) => sel.has(t.id)), ...encontrados.slice(0, 30)]
  }, [temas, elegidos, busca])

  function alternar(id: string) {
    if (elegidos.includes(id)) onChange(elegidos.filter((e) => e !== id))
    else if (!lleno) onChange([...elegidos, id])
  }

  return (
    <div className="space-y-2">
      <input
        value={busca}
        onChange={(e) => setBusca(e.target.value)}
        placeholder="Busca un tema"
        aria-label="Buscar tema"
        className={CAMPO}
      />
      <div className="flex flex-wrap gap-2">
        {visibles.map((t) => {
          const activo = elegidos.includes(t.id)
          return (
            <button
              key={t.id}
              type="button"
              aria-pressed={activo}
              disabled={!activo && lleno}
              onClick={() => alternar(t.id)}
              className={cn(
                'inline-flex items-center gap-1 rounded-full border px-3 py-1 text-sm transition-colors disabled:opacity-40',
                activo ? 'border-primary bg-primary text-primary-foreground' : 'border-border hover:bg-muted',
              )}
            >
              {activo && <Check className="size-3.5" />}
              {t.label}
            </button>
          )
        })}
      </div>
      <p className="text-xs text-muted-foreground">
        {elegidos.length} de {maximo} como mucho.
      </p>
    </div>
  )
}
