'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { LIMITE_BIENVENIDA, LIMITE_DESCRIPCION_GRUPO, LIMITE_NOMBRE_GRUPO, type Acceso } from '@/lib/grupos'
import { ElegirAcceso } from '@/components/elegir-acceso'
import { crearGrupo } from '../actions'
import { AREA, CAMPO } from '@/components/ui/campo'
import { MensajeError } from '@/components/ui/mensaje-error'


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
  const [acceso, setAcceso] = useState<Acceso>('abierto')
  const [bienvenida, setBienvenida] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function enviar(e: React.FormEvent) {
    e.preventDefault()
    setEnviando(true)
    setError(null)
    // Si sale bien, la acción redirige al grupo y esto no vuelve.
    const res = await crearGrupo({ organizacionId, hashtagId, nombre, descripcion, acceso, bienvenida })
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

      <ElegirAcceso valor={acceso} onChange={setAcceso} />

      <label className="block space-y-1.5">
        <span className="text-sm font-medium">Bienvenida (opcional)</span>
        <textarea
          value={bienvenida}
          onChange={(e) => setBienvenida(e.target.value)}
          maxLength={LIMITE_BIENVENIDA}
          rows={3}
          placeholder="Lo que leerá cada persona antes de entrar y al llegar: quiénes sois, cómo funciona el grupo."
          className={AREA}
        />
      </label>

      <MensajeError>{error}</MensajeError>

      <Button type="submit" disabled={enviando} className="w-full">
        {enviando ? 'Creando…' : 'Crear el grupo'}
      </Button>
    </form>
  )
}
