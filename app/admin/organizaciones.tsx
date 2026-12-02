'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { marcarOrganizacion, quitarOrganizacion } from './actions'

/**
 * Las organizaciones que pueden crear grupos. Se marcan a mano desde aquí: así
 * nadie se hace pasar por una asociación. Al marcar una cuenta deja de salir
 * como voluntario o como quien busca.
 */
export function Organizaciones({
  organizaciones,
  perfiles,
}: {
  organizaciones: { profile_id: string; nombre: string; alias: string; grupos: number }[]
  perfiles: { id: string; alias: string }[]
}) {
  const router = useRouter()
  const [perfil, setPerfil] = useState('')
  const [nombre, setNombre] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const yaMarcadas = new Set(organizaciones.map((o) => o.profile_id))

  async function hacer(accion: () => Promise<{ error?: string }>) {
    setOcupado(true)
    setError(null)
    const res = await accion()
    setOcupado(false)
    if (res.error) setError(res.error)
    else {
      setPerfil('')
      setNombre('')
      router.refresh()
    }
  }

  return (
    <div className="space-y-4">
      {organizaciones.length > 0 && (
        <ul className="space-y-2">
          {organizaciones.map((o) => (
            <li key={o.profile_id} className="flex items-center justify-between gap-3 rounded-xl border border-border p-4 text-sm">
              <div className="min-w-0">
                <p className="font-semibold">{o.nombre}</p>
                <p className="text-xs text-muted-foreground">
                  Cuenta: {o.alias} · {o.grupos} {o.grupos === 1 ? 'grupo' : 'grupos'}
                </p>
              </div>
              {o.grupos === 0 && (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={ocupado}
                  onClick={() => {
                    if (window.confirm(`¿Quitar la marca de organización a ${o.nombre}?`)) void hacer(() => quitarOrganizacion(o.profile_id))
                  }}
                >
                  Quitar
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (window.confirm('La cuenta dejará de salir como voluntario o como quien busca, y perderá sus temas. ¿Seguir?')) {
            void hacer(() => marcarOrganizacion(perfil, nombre))
          }
        }}
        className="space-y-2 rounded-xl border border-dashed border-border p-4"
      >
        <p className="text-sm font-medium">Marcar una cuenta como organización</p>
        <div className="flex flex-col gap-2 sm:flex-row">
          <select
            value={perfil}
            onChange={(e) => setPerfil(e.target.value)}
            required
            aria-label="Cuenta"
            className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
          >
            <option value="">Elige la cuenta</option>
            {perfiles
              .filter((p) => !yaMarcadas.has(p.id))
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.alias}
                </option>
              ))}
          </select>
          <input
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            placeholder="Nombre público (p. ej. Asociación Siette)"
            required
            maxLength={120}
            aria-label="Nombre de la organización"
            className="min-w-0 flex-1 rounded-lg border border-border bg-background px-3 py-2 text-sm"
          />
          <Button type="submit" size="sm" disabled={ocupado || !perfil || nombre.trim().length < 2}>
            Marcar
          </Button>
        </div>
        {error && <p className="text-xs text-destructive">{error}</p>}
      </form>
    </div>
  )
}
