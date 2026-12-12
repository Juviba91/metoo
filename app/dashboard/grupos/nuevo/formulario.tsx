'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { LIMITE_DESCRIPCION_GRUPO, LIMITE_NOMBRE_GRUPO } from '@/lib/grupos'
import { crearGrupo } from '../actions'
import { AREA, CAMPO } from '@/components/ui/campo'


export function FormularioGrupo({
  temas,
  asociaciones,
}: {
  temas: { id: string; label: string }[]
  /** Las asociaciones para las que puede crear. Casi siempre una. */
  asociaciones: { id: string; nombre: string }[]
}) {
  const [organizacionId, setOrganizacionId] = useState(asociaciones[0]?.id ?? '')
  const [hashtagId, setHashtagId] = useState('')
  const [nombre, setNombre] = useState('')
  const [descripcion, setDescripcion] = useState('')
  const [abierto, setAbierto] = useState(true)
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function enviar(e: React.FormEvent) {
    e.preventDefault()
    setEnviando(true)
    setError(null)
    // Si sale bien, la acción redirige al grupo y esto no vuelve.
    const res = await crearGrupo({ organizacionId, hashtagId, nombre, descripcion, abierto })
    if (res?.error) setError(res.error)
    setEnviando(false)
  }

  return (
    <form onSubmit={enviar} className="space-y-5">
      {asociaciones.length > 1 && (
        <label className="block space-y-1.5">
          <span className="text-sm font-medium">Asociación</span>
          <select value={organizacionId} onChange={(e) => setOrganizacionId(e.target.value)} className={CAMPO} required>
            {asociaciones.map((a) => (
              <option key={a.id} value={a.id}>
                {a.nombre}
              </option>
            ))}
          </select>
        </label>
      )}

      <label className="block space-y-1.5">
        <span className="text-sm font-medium">Tema</span>
        <select value={hashtagId} onChange={(e) => setHashtagId(e.target.value)} className={CAMPO} required>
          <option value="">Elige un tema</option>
          {temas.map((t) => (
            <option key={t.id} value={t.id}>
              {t.label}
            </option>
          ))}
        </select>
      </label>

      <label className="block space-y-1.5">
        <span className="text-sm font-medium">Nombre del grupo</span>
        <input
          value={nombre}
          onChange={(e) => setNombre(e.target.value)}
          maxLength={LIMITE_NOMBRE_GRUPO}
          placeholder="Por ejemplo: Familias de la UCI neonatal"
          className={CAMPO}
          required
        />
      </label>

      <label className="block space-y-1.5">
        <span className="text-sm font-medium">Para qué es (opcional)</span>
        <textarea
          value={descripcion}
          onChange={(e) => setDescripcion(e.target.value)}
          maxLength={LIMITE_DESCRIPCION_GRUPO}
          rows={3}
          placeholder="Una o dos frases: a quién va dirigido y qué se hace aquí."
          className={AREA}
        />
      </label>

      <fieldset className="space-y-2">
        <legend className="mb-1.5 text-sm font-medium">¿Quién puede entrar?</legend>
        {[
          { valor: true, titulo: 'Cualquiera', texto: 'Sale en la lista de grupos y se entra con un toque.' },
          { valor: false, titulo: 'Solo con invitación', texto: 'No sale en la lista: se entra con el enlace que compartas.' },
        ].map((o) => (
          <label
            key={String(o.valor)}
            className="flex cursor-pointer items-start gap-3 rounded-xl border border-border p-3 has-[:checked]:border-primary has-[:checked]:bg-primary/5"
          >
            <input type="radio" name="abierto" checked={abierto === o.valor} onChange={() => setAbierto(o.valor)} className="mt-1" />
            <span>
              <span className="block text-sm font-medium">{o.titulo}</span>
              <span className="block text-xs text-muted-foreground">{o.texto}</span>
            </span>
          </label>
        ))}
      </fieldset>

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      <Button type="submit" disabled={enviando} className="w-full">
        {enviando ? 'Creando…' : 'Crear el grupo'}
      </Button>
    </form>
  )
}
