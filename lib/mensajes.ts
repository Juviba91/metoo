/**
 * Lo común a los tres chats (uno a uno, equipo y grupos): el límite, la
 * validación y cómo se juntan los mensajes que vienen del servidor con los que
 * llegan en vivo y los que acabas de enviar.
 */
export const LIMITE_MENSAJE = 2000

export type Resultado<T> = { ok: true; valor: T } | { ok: false; error: string }

export function validarMensaje(texto: unknown, limite = LIMITE_MENSAJE): Resultado<string> {
  if (typeof texto !== 'string' || !texto.trim()) return { ok: false, error: 'Escribe un mensaje.' }
  const valor = texto.trim()
  if (valor.length > limite) return { ok: false, error: `El mensaje es demasiado largo (máximo ${limite} caracteres).` }
  return { ok: true, valor }
}

/** Un mensaje tal como lo pinta cualquier chat. */
export type MensajeChat = {
  id: string
  /** Quién lo escribe: el id de la persona, o 'equipo' en el chat del equipo. */
  autorId: string
  contenido: string
  creadoEn: string
  /** Enviado desde aquí y aún sin confirmar por el servidor. */
  enviando?: boolean
  /** Oculto por quien modera (solo lo ve quien modera). */
  oculto?: boolean
}

/** Margen para casar un mensaje que acabas de enviar con el que devuelve el servidor. */
const VENTANA_MS = 2 * 60_000

/**
 * La lista que se pinta: lo del servidor (`base`, la verdad), más lo llegado
 * en vivo que el servidor aún no ha devuelto, más lo que acabas de enviar.
 *
 * - Lo llegado en vivo con el mismo id que algo de `base` lo sustituye: es más
 *   nuevo (p. ej. un mensaje que se acaba de ocultar).
 * - Un mensaje que estás enviando desaparece en cuanto hay uno real del mismo
 *   autor y con el mismo texto, enviado después; así no se ve dos veces ni
 *   parpadea si un refresco salió antes del envío. Cada real casa con uno solo.
 *
 * Lineal salvo el orden final.
 */
export function fusionarMensajes(base: MensajeChat[], extra: MensajeChat[]): MensajeChat[] {
  const porId = new Map<string, MensajeChat>()
  for (const m of base) porId.set(m.id, m)
  for (const m of extra) if (!m.enviando) porId.set(m.id, m)
  const reales = [...porId.values()]

  // Cuántos reales hay de cada autor y texto, con su hora, para casar con lo pendiente.
  const libres = new Map<string, number[]>()
  for (const m of reales) {
    const k = `${m.autorId}\u0000${m.contenido}`
    const lista = libres.get(k) ?? []
    lista.push(Date.parse(m.creadoEn))
    libres.set(k, lista)
  }

  const pendientes = extra.filter((p) => {
    if (!p.enviando) return false
    const horas = libres.get(`${p.autorId}\u0000${p.contenido}`)
    const desde = Date.parse(p.creadoEn) - VENTANA_MS
    const i = horas?.findIndex((t) => t >= desde) ?? -1
    if (i === -1) return true
    horas!.splice(i, 1)
    return false
  })

  return [...reales, ...pendientes].sort((a, b) => a.creadoEn.localeCompare(b.creadoEn) || a.id.localeCompare(b.id))
}

/** El último mensaje de otra persona: cambia solo cuando llega algo ajeno (para marcar leído). */
export function ultimoAjeno(mensajes: MensajeChat[], yo: string): string | undefined {
  for (let i = mensajes.length - 1; i >= 0; i--) {
    if (mensajes[i].autorId !== yo && !mensajes[i].enviando) return mensajes[i].id
  }
  return undefined
}
