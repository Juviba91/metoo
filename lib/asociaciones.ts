/**
 * Asociaciones (migración 20261212): lo que no depende de la base.
 *
 * Una asociación se da de alta sola con una cuenta aparte, queda pendiente
 * hasta que el admin la aprueba y, desde entonces, tiene ficha pública, crea
 * grupos y convoca encuentros. La base vuelve a comprobarlo todo; esto es para
 * contestar antes y con un mensaje claro.
 */
import type { Resultado } from '@/lib/mensajes'
import { toSlug } from '@/lib/slug'

export const LIMITES_ASOCIACION = { nombre: 80, nombreLegal: 200, descripcion: 600, temas: 5 } as const

/** Rutas fijas bajo /asociaciones: ninguna ficha puede llamarse así. */
const RESERVADOS = new Set(['alta', 'tema', 'provincia'])

function texto(v: unknown): string {
  return typeof v === 'string' ? v.trim() : ''
}

/**
 * CIF de una entidad: letra, siete cifras y un control (cifra o letra A-J).
 * Las asociaciones empiezan por G, pero una fundación (G), una cooperativa (F)
 * o una entidad religiosa (R) también acompañan: no se cierra a una letra.
 * El control se comprueba de verdad para pillar erratas antes de que lo mire
 * el admin.
 */
export function validarCif(valor: unknown): Resultado<string> {
  const cif = texto(valor).toUpperCase().replace(/[\s-]/g, '')
  const m = /^([A-Z])(\d{7})([0-9A-J])$/.exec(cif)
  if (!m) return { ok: false, error: 'El CIF tiene una letra, siete cifras y un control (p. ej. G12345678).' }

  const digitos = m[2].split('').map(Number)
  let suma = 0
  digitos.forEach((d, i) => {
    if (i % 2 === 1) suma += d
    else {
      const doble = d * 2
      suma += Math.floor(doble / 10) + (doble % 10)
    }
  })
  const control = (10 - (suma % 10)) % 10
  const esperado = [String(control), 'JABCDEFGHI'[control]]
  if (!esperado.includes(m[3])) return { ok: false, error: 'Ese CIF no cuadra: revisa las cifras.' }
  return { ok: true, valor: cif }
}

function validarWeb(valor: unknown): Resultado<string | null> {
  let web = texto(valor)
  if (!web) return { ok: true, valor: null }
  if (!/^https?:\/\//i.test(web)) web = `https://${web}`
  try {
    const u = new URL(web)
    if (!u.hostname.includes('.')) throw new Error()
    return { ok: true, valor: u.toString().replace(/\/$/, '') }
  } catch {
    return { ok: false, error: 'Revisa la web (p. ej. https://miasociacion.org).' }
  }
}

function validarEmail(valor: unknown): Resultado<string> {
  const email = texto(valor).toLowerCase()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, error: 'Revisa el correo de contacto.' }
  return { ok: true, valor: email }
}

function validarTemas(valor: unknown): Resultado<string[]> {
  const temas = Array.isArray(valor) ? [...new Set(valor.filter((t): t is string => typeof t === 'string' && t.length > 0))] : []
  if (temas.length === 0) return { ok: false, error: 'Elige al menos un tema.' }
  if (temas.length > LIMITES_ASOCIACION.temas) return { ok: false, error: `Como mucho ${LIMITES_ASOCIACION.temas} temas.` }
  return { ok: true, valor: temas }
}

function validarDescripcion(valor: unknown): Resultado<string | null> {
  const d = texto(valor)
  if (d.length > LIMITES_ASOCIACION.descripcion) {
    return { ok: false, error: `La presentación es demasiado larga (máximo ${LIMITES_ASOCIACION.descripcion}).` }
  }
  return { ok: true, valor: d || null }
}

/** La parte de la ficha que la asociación puede cambiar después. */
export type DatosFicha = { web: string | null; email: string; descripcion: string | null; temas: string[] }

export function validarFicha(v: { web?: unknown; email?: unknown; descripcion?: unknown; temas?: unknown }): Resultado<DatosFicha> {
  const web = validarWeb(v.web)
  if (!web.ok) return web
  const email = validarEmail(v.email)
  if (!email.ok) return email
  const descripcion = validarDescripcion(v.descripcion)
  if (!descripcion.ok) return descripcion
  const temas = validarTemas(v.temas)
  if (!temas.ok) return temas
  return { ok: true, valor: { web: web.valor, email: email.valor, descripcion: descripcion.valor, temas: temas.valor } }
}

export type DatosAlta = DatosFicha & { nombre: string; nombreLegal: string; cif: string | null; slug: string }

export function validarAlta(v: {
  nombre?: unknown
  nombreLegal?: unknown
  cif?: unknown
  web?: unknown
  email?: unknown
  descripcion?: unknown
  temas?: unknown
}): Resultado<DatosAlta> {
  const nombre = texto(v.nombre).replace(/\s+/g, ' ')
  if (nombre.length < 2) return { ok: false, error: 'Escribe el nombre de la asociación.' }
  if (nombre.length > LIMITES_ASOCIACION.nombre) {
    return { ok: false, error: `El nombre es demasiado largo (máximo ${LIMITES_ASOCIACION.nombre}). Pon el corto, el que usáis.` }
  }
  const slug = slugAsociacion(nombre)
  if (!slug) return { ok: false, error: 'El nombre necesita alguna letra o cifra.' }

  const nombreLegal = texto(v.nombreLegal).replace(/\s+/g, ' ')
  if (nombreLegal.length < 2) return { ok: false, error: 'Escribe el nombre legal, el que sale en el registro.' }
  if (nombreLegal.length > LIMITES_ASOCIACION.nombreLegal) return { ok: false, error: 'El nombre legal es demasiado largo.' }

  // El CIF es opcional: no toda entidad lo tiene a mano al darse de alta. Si se
  // escribe, se comprueba igual (letra, cifras y control) para pillar erratas.
  const cif: Resultado<string | null> = texto(v.cif) ? validarCif(v.cif) : { ok: true, valor: null }
  if (!cif.ok) return cif

  const ficha = validarFicha(v)
  if (!ficha.ok) return ficha

  return { ok: true, valor: { ...ficha.valor, nombre, nombreLegal, cif: cif.valor, slug } }
}

/**
 * La dirección de la ficha: /asociaciones/<slug>. Sin las palabras que llevan
 * casi todas («asociación», «de», «la»…) queda corta y reconocible:
 * «Asociación Siette» → `siette`. Si no queda nada, se usa el nombre entero.
 */
export function slugAsociacion(nombre: string): string {
  const vacias = new Set(['asociacion', 'associacio', 'fundacion', 'fundacio', 'de', 'del', 'la', 'el', 'los', 'las', 'y', 'para', 'por'])
  const entero = toSlug(nombre).slice(0, 60).replace(/-+$/, '')
  const corto = entero
    .split('-')
    .filter((p) => p && !vacias.has(p))
    .join('-')
  const slug = corto.length >= 2 ? corto : entero
  return RESERVADOS.has(slug) ? `${slug}-asociacion` : slug
}

export type EstadoAsociacion = 'pendiente' | 'aprobada' | 'rechazada' | 'baja'

/** Una fila de la vista pública `asociaciones_publicas`. */
export type AsociacionPublica = {
  slug: string
  nombre: string
  nombre_legal: string | null
  cif: string | null
  web: string | null
  email_contacto: string | null
  descripcion: string | null
  verificada_en: string | null
  temas: { slug: string; label: string }[]
  grupos: { id: string; nombre: string; descripcion: string | null; tema: string; miembros: number }[]
  recursos: Recurso[]
  encuentros: { id: string; titulo: string; empieza_en: string; modalidad: 'presencial' | 'online'; plazas: number | null; apuntados: number }[]
  logo_url: string | null
  provincia: string | null
  modalidad: 'presencial' | 'online' | 'ambas' | null
  seguidores: number
  busca_voluntarios: boolean
  url_colabora: string | null
  respuesta: Respuesta | null
  fijada: { id: string; content: string; imagen_url: string | null; created_at: string } | null
  /** Lo que tarda de verdad en contestar (migración 20261222); null si aún no hay datos. */
  respuesta_calculada: Respuesta | 'lento' | null
}

/** Cuánto tarda en responder: de opción cerrada, la elige la asociación. */
export type Respuesta = 'mismo_dia' | 'dias' | 'semana'

export const RESPUESTAS: Record<Respuesta, string> = {
  mismo_dia: 'Suele responder en el día',
  dias: 'Suele responder en 1–2 días',
  semana: 'Suele responder en una semana',
}

/**
 * Lo que la ficha dice de cuánto tarda en responder. Manda lo calculado con
 * sus conversaciones; si tarda más de una semana, no se dice nada (ni lo que
 * declare). Sin datos aún, lo que declara la asociación.
 */
export function textoRespuesta(a: Pick<AsociacionPublica, 'respuesta' | 'respuesta_calculada'>): string | null {
  if (a.respuesta_calculada) return a.respuesta_calculada === 'lento' ? null : RESPUESTAS[a.respuesta_calculada]
  return a.respuesta ? RESPUESTAS[a.respuesta] : null
}

export function respuestaValida(valor: unknown): Respuesta | null {
  return typeof valor === 'string' && valor in RESPUESTAS ? (valor as Respuesta) : null
}

/** Hasta 3 respuestas guardadas, de hasta 500 letras; las vacías no cuentan. */
export const MAX_RESPUESTAS_GUARDADAS = 3

/** El enlace para colaborar (hazte socio, dona…): opcional y siempre https. */
export function validarUrlColabora(valor: unknown): Resultado<string | null> {
  const r = validarWeb(texto(valor).replace(/^http:\/\//i, 'https://'))
  if (!r.ok) return { ok: false, error: 'Revisa el enlace para colaborar (p. ej. https://miasociacion.org/socios).' }
  if (r.valor && r.valor.length > 300) return { ok: false, error: 'El enlace es demasiado largo.' }
  return r
}

export function validarRespuestasGuardadas(lista: unknown): Resultado<string[]> {
  const textos = (Array.isArray(lista) ? lista : [])
    .map((t) => (typeof t === 'string' ? t.trim() : ''))
    .filter(Boolean)
  if (textos.length > MAX_RESPUESTAS_GUARDADAS) return { ok: false, error: `Como mucho ${MAX_RESPUESTAS_GUARDADAS} respuestas.` }
  if (textos.some((t) => t.length > 500)) return { ok: false, error: 'Cada respuesta, hasta 500 letras.' }
  return { ok: true, valor: textos }
}

/**
 * Las iniciales con las que se pinta una asociación sin logo: las de las dos
 * primeras palabras, sin el «Asociación» o «Fundación» del principio
 * («Asociación Siette» → «S»). Una sola regla para la app y las imágenes.
 */
export function inicialesDe(nombre: string): string {
  return nombre
    .replace(/^(asociaci[oó]n|fundaci[oó]n)\s+/i, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('')
}

/** «siette.org» en vez de «https://www.siette.org/»: lo que se lee en una ficha. */
export function webLegible(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return url
  }
}

export type Recurso = { titulo: string; url: string }

/**
 * Los recursos de la ficha: enlaces web o teléfonos. Un teléfono se escribe
 * como se quiera («717 003 717») y se guarda como `tel:` para que se pueda
 * pulsar. Las filas vacías se ignoran.
 */
export function validarRecursos(lista: unknown): Resultado<Recurso[]> {
  const filas = (Array.isArray(lista) ? lista : []) as { titulo?: unknown; url?: unknown }[]
  const recursos: Recurso[] = []
  for (const f of filas) {
    const titulo = texto(f?.titulo)
    const bruto = texto(f?.url)
    if (!titulo && !bruto) continue
    if (titulo.length < 2 || titulo.length > 100) return { ok: false, error: 'Cada recurso necesita un título (hasta 100 letras).' }
    const telefono = bruto.replace(/^tel:/i, '').replace(/[\s.-]/g, '')
    let url: string
    if (/^\+?\d{3,15}$/.test(telefono)) url = `tel:${telefono}`
    else {
      const web = validarWeb(bruto)
      if (!web.ok || !web.valor) return { ok: false, error: `«${titulo}»: pon una web (https://…) o un teléfono.` }
      url = web.valor
    }
    recursos.push({ titulo, url })
  }
  if (recursos.length > 10) return { ok: false, error: 'Como mucho 10 recursos.' }
  return { ok: true, valor: recursos }
}

/** Cómo se lee un recurso: el teléfono, con espacios; la web, el dominio. */
export function recursoLegible(url: string): string {
  if (url.startsWith('tel:')) return url.slice(4).replace(/(\d{3})(?=\d)/g, '$1 ').trim()
  return webLegible(url)
}
