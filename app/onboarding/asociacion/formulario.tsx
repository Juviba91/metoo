'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { AREA, CAMPO } from '@/components/ui/campo'
import { ElegirTemas } from '@/components/elegir-temas'
import { LIMITES_ASOCIACION } from '@/lib/asociaciones'
import { altaAsociacion } from '@/app/dashboard/asociacion/actions'
import { MensajeError } from '@/components/ui/mensaje-error'

export function FormularioAlta({
  temas,
  emailInicial = '',
}: {
  temas: { id: string; label: string }[]
  /** El correo con el que se ha entrado: de partida, también el de contacto. */
  emailInicial?: string
}) {
  const [nombre, setNombre] = useState('')
  const [nombreLegal, setNombreLegal] = useState('')
  const [cif, setCif] = useState('')
  const [web, setWeb] = useState('')
  const [email, setEmail] = useState(emailInicial)
  const [descripcion, setDescripcion] = useState('')
  const [elegidos, setElegidos] = useState<string[]>([])
  const [representa, setRepresenta] = useState(false)
  const [aceptaTextos, setAceptaTextos] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function enviar(e: React.FormEvent) {
    e.preventDefault()
    setEnviando(true)
    setError(null)
    // Si sale bien, la acción lleva al panel de la asociación y esto no vuelve.
    const res = await altaAsociacion({
      nombre,
      nombreLegal,
      cif,
      web,
      email,
      descripcion,
      temas: elegidos,
      representa,
      aceptaTextos,
    })
    if (res?.error) setError(res.error)
    setEnviando(false)
  }

  return (
    <form onSubmit={enviar} className="space-y-6">
      <fieldset className="space-y-4">
        <legend className="mb-1 text-sm font-semibold">La entidad</legend>
        <Campo etiqueta="Nombre" ayuda="El que usáis y reconoce la gente. Sale en la ficha y en vuestros grupos.">
          <input value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={LIMITES_ASOCIACION.nombre} className={CAMPO} required />
        </Campo>
        <Campo etiqueta="Nombre legal" ayuda="Tal como figura en el registro de asociaciones.">
          <input value={nombreLegal} onChange={(e) => setNombreLegal(e.target.value)} maxLength={LIMITES_ASOCIACION.nombreLegal} className={CAMPO} required />
        </Campo>
        <Campo etiqueta="CIF (opcional)" ayuda="Si lo tenéis a mano. Ayuda a que revisemos el alta más rápido.">
          <input value={cif} onChange={(e) => setCif(e.target.value)} maxLength={12} placeholder="G12345678" autoCapitalize="characters" className={CAMPO} />
        </Campo>
      </fieldset>

      <fieldset className="space-y-4">
        <legend className="mb-1 text-sm font-semibold">La ficha pública</legend>
        <p className="-mt-2 text-xs leading-relaxed text-muted-foreground">
          Todo esto sale en vuestra página en metoo, que cualquiera puede ver y encontrar en Google.
        </p>
        <Campo etiqueta="Correo de contacto" ayuda="El que queréis que use la gente para escribiros. Os hemos puesto el de la cuenta; cambiadlo si queréis otro.">
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={CAMPO} required />
        </Campo>
        <Campo etiqueta="Web (opcional)">
          <input value={web} onChange={(e) => setWeb(e.target.value)} placeholder="miasociacion.org" inputMode="url" className={CAMPO} />
        </Campo>
        <Campo etiqueta="Quiénes sois (opcional)" ayuda={`Dos o tres frases. Máximo ${LIMITES_ASOCIACION.descripcion} caracteres.`}>
          <textarea value={descripcion} onChange={(e) => setDescripcion(e.target.value)} maxLength={LIMITES_ASOCIACION.descripcion} rows={4} className={AREA} />
        </Campo>
        <div className="space-y-1.5">
          <span className="text-sm font-medium">Temas en los que acompañáis</span>
          <ElegirTemas temas={temas} elegidos={elegidos} onChange={setElegidos} maximo={LIMITES_ASOCIACION.temas} />
        </div>
      </fieldset>

      <div className="space-y-3 rounded-xl border border-border p-4 text-sm">
        <label className="flex cursor-pointer items-start gap-3">
          <input type="checkbox" checked={representa} onChange={(e) => setRepresenta(e.target.checked)} className="mt-0.5 size-4" />
          <span>Formo parte de esta entidad y puedo darla de alta en su nombre.</span>
        </label>
        <label className="flex cursor-pointer items-start gap-3">
          <input type="checkbox" checked={aceptaTextos} onChange={(e) => setAceptaTextos(e.target.checked)} className="mt-0.5 size-4" />
          <span>
            He leído los{' '}
            <Link href="/terminos#asociaciones" target="_blank" className="underline">
              términos
            </Link>{' '}
            (también lo que toca a las asociaciones) y la{' '}
            <Link href="/privacidad" target="_blank" className="underline">
              política de privacidad
            </Link>
            .
          </span>
        </label>
      </div>

      <MensajeError>{error}</MensajeError>

      <Button type="submit" className="w-full" disabled={enviando || !representa || !aceptaTextos || elegidos.length === 0}>
        {enviando ? 'Enviando…' : 'Enviar el alta'}
      </Button>
      <p className="text-center text-xs text-muted-foreground">
        Revisamos cada alta a mano. Os escribimos al correo con el que habéis entrado cuando esté aprobada.
      </p>
    </form>
  )
}

/** La ayuda va fuera de la etiqueta: dentro, los lectores de pantalla la leían como parte del nombre del campo. */
function Campo({ etiqueta, ayuda, children }: { etiqueta: string; ayuda?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label className="block space-y-1.5">
        <span className="text-sm font-medium">{etiqueta}</span>
        {children}
      </label>
      {ayuda && <p className="text-xs leading-relaxed text-muted-foreground">{ayuda}</p>}
    </div>
  )
}
