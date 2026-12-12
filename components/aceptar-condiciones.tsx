'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { MensajeError } from '@/components/ui/mensaje-error'
import type { ResultadoAccion } from '@/lib/acciones'

/**
 * Lo que se acepta antes de entrar en algo (un grupo, el equipo de una
 * asociación), con su casilla y antes del botón. No es letra pequeña: es lo que
 * cambia respecto al resto de metoo, así que va entero.
 *
 * `aceptar` recibe si se marcó la casilla: la acción lo vuelve a comprobar en
 * el servidor. Si sale bien puede redirigir; si no, `alTerminar` (p. ej.
 * refrescar la página).
 */
export function AceptarCondiciones({
  condiciones,
  casilla,
  boton,
  botonEnviando,
  aceptar,
  alTerminar,
}: {
  condiciones: string[]
  casilla: string
  boton: string
  botonEnviando: string
  aceptar: (acepto: boolean) => Promise<ResultadoAccion | undefined>
  alTerminar?: () => void
}) {
  const [acepto, setAcepto] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function entrar() {
    setEnviando(true)
    setError(null)
    const res = await aceptar(acepto)
    setEnviando(false)
    if (res?.error) setError(res.error)
    else alTerminar?.()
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
        <span>{casilla}</span>
      </label>
      <MensajeError>{error}</MensajeError>
      <Button onClick={entrar} disabled={!acepto || enviando} className="w-full">
        {enviando ? botonEnviando : boton}
      </Button>
    </div>
  )
}
