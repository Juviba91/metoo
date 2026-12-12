'use client'

import { MODOS_ACCESO, type Acceso } from '@/lib/grupos'

/** «¿Quién puede entrar?»: al crear un grupo y en sus ajustes. */
export function ElegirAcceso({ valor, onChange }: { valor: Acceso; onChange: (a: Acceso) => void }) {
  return (
    <fieldset className="space-y-2">
      <legend className="mb-1.5 text-sm font-medium">¿Quién puede entrar?</legend>
      {MODOS_ACCESO.map((o) => (
        <label
          key={o.valor}
          className="flex cursor-pointer items-start gap-3 rounded-xl border border-border p-3 has-[:checked]:border-primary has-[:checked]:bg-primary/5"
        >
          <input type="radio" name="acceso" checked={valor === o.valor} onChange={() => onChange(o.valor)} className="mt-1" />
          <span>
            <span className="block text-sm font-medium">{o.titulo}</span>
            <span className="block text-xs text-muted-foreground">{o.texto}</span>
          </span>
        </label>
      ))}
    </fieldset>
  )
}
