'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { unirseAEquipo } from '../../actions'

/** Lo que implica entrar en el equipo, con casilla y antes del botón. */
export function UnirseAEquipo({ codigo, condiciones }: { codigo: string; condiciones: string[] }) {
  const [acepto, setAcepto] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function entrar() {
    setEnviando(true)
    setError(null)
    // Si sale bien, la acción lleva a los grupos y esto no vuelve.
    const res = await unirseAEquipo(codigo, acepto)
    if (res?.error) setError(res.error)
    setEnviando(false)
  }

  return (
    <div className="space-y-4 rounded-xl border border-border p-4">
      <p className="font-semibold">Antes de entrar</p>
      <ul className="ml-4 list-disc space-y-1.5 text-sm leading-relaxed text-muted-foreground">
        {condiciones.map((c) => (
          <li key={c}>{c}</li>
        ))}
      </ul>
      <label className="flex cursor-pointer items-start gap-3 text-sm">
        <input type="checkbox" checked={acepto} onChange={(e) => setAcepto(e.target.checked)} className="mt-0.5 size-4" />
        <span>Lo entiendo y quiero entrar en el equipo.</span>
      </label>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <Button onClick={entrar} disabled={!acepto || enviando} className="w-full">
        {enviando ? 'Entrando…' : 'Entrar en el equipo'}
      </Button>
    </div>
  )
}
