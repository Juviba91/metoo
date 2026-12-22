/**
 * Actividad reciente: lo que el embudo (que cuenta desde el principio) no dice.
 *
 * Con 14 cuentas, «se registraron 14» no avisa de que ninguna ha vuelto esta
 * semana. Esto sí: quién ha entrado hace poco, cómo va el lado de quien
 * acompaña (disponibles → les han escrito → han respondido) y cuántas personas
 * pueden recibir avisos en el móvil. Personas, no filas, sin cuentas de prueba.
 */
export type EntradaActividad = {
  usuarios: { id: string; email: string | null; created_at?: string | null; last_sign_in_at?: string | null }[]
  perfiles: { id: string; role: string; is_active: boolean; deleted_at: string | null }[]
  conexiones: { seeker_id: string; volunteer_id: string; status: string; abre_voluntario?: boolean | null }[]
  /** `profile_id` de cada suscripción a avisos en el móvil. */
  suscripciones: { profile_id: string }[]
  ahora?: Date
}

export type LineaActividad = { etiqueta: string; personas: number; de?: number }

const DIA = 86_400_000

export function calcularActividad({ usuarios, perfiles, conexiones, suscripciones, ahora = new Date() }: EntradaActividad): LineaActividad[] {
  const reales = usuarios.filter((u) => !(u.email ?? '').endsWith('@test.local'))
  const ids = new Set(reales.map((u) => u.id))
  const vivos = perfiles.filter((p) => !p.deleted_at && ids.has(p.id))
  const desde = (dias: number) => ahora.getTime() - dias * DIA
  const reciente = (iso: string | null | undefined, dias: number) => Boolean(iso) && new Date(iso as string).getTime() >= desde(dias)

  const voluntarios = vivos.filter((p) => p.role === 'volunteer' && p.is_active)
  const idsVoluntarios = new Set(voluntarios.map((p) => p.id))

  // A quién le han pedido hablar (el destinatario es quien acompaña, salvo que
  // abriera él: entonces es quien busca) y quién ya ha aceptado.
  const recibieron = new Set<string>()
  const aceptaron = new Set<string>()
  for (const c of conexiones) {
    const destinatario = c.abre_voluntario ? c.seeker_id : c.volunteer_id
    if (!idsVoluntarios.has(destinatario)) continue
    recibieron.add(destinatario)
    if (c.status === 'accepted') aceptaron.add(destinatario)
  }

  const conAvisos = new Set(suscripciones.map((s) => s.profile_id).filter((id) => ids.has(id)))

  return [
    { etiqueta: 'Han entrado en los últimos 7 días', personas: reales.filter((u) => reciente(u.last_sign_in_at, 7)).length, de: reales.length },
    { etiqueta: 'Han entrado en los últimos 30 días', personas: reales.filter((u) => reciente(u.last_sign_in_at, 30)).length, de: reales.length },
    { etiqueta: 'Se registraron en los últimos 7 días', personas: reales.filter((u) => reciente(u.created_at, 7)).length, de: reales.length },
    { etiqueta: 'Voluntarios disponibles', personas: voluntarios.length },
    { etiqueta: '… a los que alguien ha pedido hablar', personas: recibieron.size, de: voluntarios.length },
    { etiqueta: '… que han aceptado alguna conversación', personas: aceptaron.size, de: voluntarios.length },
    { etiqueta: 'Con avisos en el móvil activados', personas: conAvisos.size, de: reales.length },
  ]
}
