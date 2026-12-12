'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { AREA, CAMPO } from '@/components/ui/campo'
import { MensajeError } from '@/components/ui/mensaje-error'
import { crearEncuentro } from '../actions'

type Grupo = { id: string; nombre: string; organizacion_id: string }

export function FormularioEncuentro({
  asociaciones,
  grupos,
  grupoInicial,
}: {
  asociaciones: { id: string; nombre: string }[]
  grupos: Grupo[]
  grupoInicial: string
}) {
  const inicial = grupos.find((g) => g.id === grupoInicial)
  const [organizacionId, setOrganizacionId] = useState(inicial?.organizacion_id ?? asociaciones[0]?.id ?? '')
  const [grupoId, setGrupoId] = useState(inicial?.id ?? '')
  const [titulo, setTitulo] = useState('')
  const [descripcion, setDescripcion] = useState('')
  const [fecha, setFecha] = useState('')
  const [hora, setHora] = useState('18:00')
  const [duracion, setDuracion] = useState('60')
  const [modalidad, setModalidad] = useState<'presencial' | 'online'>('presencial')
  const [lugar, setLugar] = useState('')
  const [plazas, setPlazas] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const susGrupos = grupos.filter((g) => g.organizacion_id === organizacionId)

  async function enviar(e: React.FormEvent) {
    e.preventDefault()
    setEnviando(true)
    setError(null)
    // Si sale bien, la acción lleva al encuentro y esto no vuelve.
    const res = await crearEncuentro({ organizacionId, grupoId, titulo, descripcion, fecha, hora, duracion, modalidad, lugar, plazas })
    if (res?.error) setError(res.error)
    setEnviando(false)
  }

  return (
    <form onSubmit={enviar} className="space-y-5">
      {asociaciones.length > 1 && (
        <Campo etiqueta="Asociación">
          <select
            value={organizacionId}
            onChange={(e) => {
              setOrganizacionId(e.target.value)
              setGrupoId('')
            }}
            className={CAMPO}
          >
            {asociaciones.map((a) => (
              <option key={a.id} value={a.id}>
                {a.nombre}
              </option>
            ))}
          </select>
        </Campo>
      )}

      <Campo etiqueta="Para quién">
        <select value={grupoId} onChange={(e) => setGrupoId(e.target.value)} className={CAMPO}>
          <option value="">Abierto: cualquiera con cuenta (sale en vuestra ficha)</option>
          {susGrupos.map((g) => (
            <option key={g.id} value={g.id}>
              Solo el grupo «{g.nombre}»
            </option>
          ))}
        </select>
      </Campo>

      <Campo etiqueta="Título">
        <input value={titulo} onChange={(e) => setTitulo(e.target.value)} maxLength={120} placeholder="Por ejemplo: Café de familias de la UCI" className={CAMPO} required />
      </Campo>

      <div className="grid grid-cols-2 gap-3">
        <Campo etiqueta="Día">
          <input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} className={CAMPO} required />
        </Campo>
        <Campo etiqueta="Hora (Madrid)">
          <input type="time" value={hora} onChange={(e) => setHora(e.target.value)} className={CAMPO} required />
        </Campo>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Campo etiqueta="Duración (minutos)">
          <input type="number" min={15} max={600} step={15} value={duracion} onChange={(e) => setDuracion(e.target.value)} className={CAMPO} />
        </Campo>
        <Campo etiqueta="Plazas (vacío: sin límite)">
          <input type="number" min={1} max={1000} value={plazas} onChange={(e) => setPlazas(e.target.value)} className={CAMPO} />
        </Campo>
      </div>

      <fieldset className="space-y-2">
        <legend className="mb-1.5 text-sm font-medium">Cómo</legend>
        <div className="flex gap-2">
          {(['presencial', 'online'] as const).map((m) => (
            <label key={m} className="flex flex-1 cursor-pointer items-center gap-2 rounded-xl border border-border p-3 text-sm has-[:checked]:border-primary has-[:checked]:bg-primary/5">
              <input type="radio" name="modalidad" checked={modalidad === m} onChange={() => setModalidad(m)} />
              {m === 'presencial' ? 'En persona' : 'Por videollamada'}
            </label>
          ))}
        </div>
      </fieldset>

      <Campo etiqueta={modalidad === 'online' ? 'Enlace de la videollamada' : 'Dirección'}>
        <input
          value={lugar}
          onChange={(e) => setLugar(e.target.value)}
          maxLength={300}
          placeholder={modalidad === 'online' ? 'https://…' : 'Calle, número, ciudad'}
          inputMode={modalidad === 'online' ? 'url' : 'text'}
          className={CAMPO}
          required
        />
      </Campo>

      <Campo etiqueta="De qué va (opcional)">
        <textarea value={descripcion} onChange={(e) => setDescripcion(e.target.value)} maxLength={600} rows={3} className={AREA} />
      </Campo>

      <MensajeError>{error}</MensajeError>
      <Button type="submit" className="w-full" disabled={enviando}>
        {enviando ? 'Convocando…' : 'Convocar'}
      </Button>
    </form>
  )
}

function Campo({ etiqueta, children }: { etiqueta: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-sm font-medium">{etiqueta}</span>
      {children}
    </label>
  )
}
