'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { unirseAGrupo } from '../actions'

/**
 * Lo que se acepta al entrar, con casilla. No es letra pequeña: es lo que
 * cambia respecto al resto de metoo (aquí te ve más gente, y una organización
 * lo ve todo), así que va entero y antes del botón.
 */
export function UnirseAGrupo({
  grupoId,
  codigo,
  condiciones,
}: {
  grupoId: string
  codigo: string | null
  condiciones: string[]
}) {
  const router = useRouter()
  const [acepto, setAcepto] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function entrar() {
    setEnviando(true)
    setError(null)
    const res = await unirseAGrupo(grupoId, codigo, acepto)
    setEnviando(false)
    if (res.error) {
      setError(res.error)
      return
    }
    router.refresh()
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
        <span>Lo entiendo y quiero entrar en el grupo.</span>
      </label>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <Button onClick={entrar} disabled={!acepto || enviando} className="w-full">
        {enviando ? 'Entrando…' : 'Entrar en el grupo'}
      </Button>
    </div>
  )
}
