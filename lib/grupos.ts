/**
 * Grupos de asociaciones (migraciones 20261202 y 20261212).
 *
 * Una asociación aprobada (o alguien de su equipo) crea grupos de un tema;
 * dentro, la gente habla entre sí y comparte material. La asociación y su
 * equipo ven quién está y todo lo que se escribe, y aprueban el material antes
 * de que lo vean los demás. Lo que aquí
 * hay es lo que no depende de la base: validaciones y textos.
 */
import type { Resultado } from '@/lib/mensajes'
import { sinTildes } from '@/lib/slug'

export const LIMITE_NOMBRE_GRUPO = 80
export const LIMITE_DESCRIPCION_GRUPO = 500
export const LIMITE_TITULO_MATERIAL = 120
/** Lo mismo que el almacenamiento (`file_size_limit`) y por debajo del de Vercel. */
export const LIMITE_ARCHIVO = 4 * 1024 * 1024
export const TIPOS_ARCHIVO = ['application/pdf', 'image/png', 'image/jpeg'] as const

/**
 * Lo que se acepta al entrar. Va en la pantalla, con casilla, y la base apunta
 * cuándo (`grupo_miembros.consentimiento_en`). Si cambia de fondo, cambia
 * también la política de privacidad.
 */
export function textoConsentimiento(organizacion: string): string[] {
  return [
    `${organizacion} y su equipo moderan este grupo: ven quién está y todo lo que se escribe, también los mensajes que oculten.`,
    'Las demás personas del grupo verán tu alias, tus mensajes y el material que compartas.',
    'Lo que subas no lo verá nadie más hasta que la asociación lo apruebe.',
    'Si escribes algo que suene a que estás en riesgo, avisamos a la asociación para que pueda ayudarte (sin el texto en el aviso).',
    'Puedes salir cuando quieras. Si te das de baja de metoo, se borran tus mensajes en los grupos.',
  ]
}

function texto(v: unknown): string {
  return typeof v === 'string' ? v.trim() : ''
}

/**
 * Cómo se entra en un grupo. En la base son dos columnas (`abierto`,
 * `solicitud`); aquí, una sola elección para que no haya combinaciones raras.
 */
export type Acceso = 'abierto' | 'solicitud' | 'invitacion'

export const MODOS_ACCESO: { valor: Acceso; titulo: string; texto: string }[] = [
  { valor: 'abierto', titulo: 'Cualquiera', texto: 'Sale en la lista de grupos y se entra con un toque.' },
  { valor: 'solicitud', titulo: 'Pidiendo entrar', texto: 'Sale en la lista, pero cada persona pide entrar y vosotros la aceptáis.' },
  { valor: 'invitacion', titulo: 'Solo con invitación', texto: 'No sale en la lista: se entra con el enlace que compartáis.' },
]

export function accesoDe(g: { abierto: boolean; solicitud?: boolean | null }): Acceso {
  return g.abierto ? 'abierto' : g.solicitud ? 'solicitud' : 'invitacion'
}

function aAcceso(v: unknown): Acceso | null {
  return v === 'abierto' || v === 'solicitud' || v === 'invitacion' ? v : null
}

export const LIMITE_BIENVENIDA = 500
export const LIMITE_AVISO = 500

export type DatosGrupo = {
  hashtagId: string
  nombre: string
  descripcion: string | null
  abierto: boolean
  solicitud: boolean
  bienvenida: string | null
}

export function validarGrupo(v: {
  hashtagId?: unknown
  nombre?: unknown
  descripcion?: unknown
  abierto?: unknown
  acceso?: unknown
  bienvenida?: unknown
}): Resultado<DatosGrupo> {
  const hashtagId = texto(v.hashtagId)
  const nombre = texto(v.nombre)
  const descripcion = texto(v.descripcion)
  const bienvenida = texto(v.bienvenida)
  if (!hashtagId) return { ok: false, error: 'Elige el tema del grupo.' }
  if (nombre.length < 3) return { ok: false, error: 'El nombre necesita al menos 3 letras.' }
  if (nombre.length > LIMITE_NOMBRE_GRUPO) return { ok: false, error: `El nombre es demasiado largo (máximo ${LIMITE_NOMBRE_GRUPO}).` }
  if (descripcion.length > LIMITE_DESCRIPCION_GRUPO) {
    return { ok: false, error: `La descripción es demasiado larga (máximo ${LIMITE_DESCRIPCION_GRUPO}).` }
  }
  if (bienvenida.length > LIMITE_BIENVENIDA) return { ok: false, error: `La bienvenida es demasiado larga (máximo ${LIMITE_BIENVENIDA}).` }
  // `acceso` manda; `abierto` suelto es la forma de antes.
  const acceso = aAcceso(v.acceso) ?? (v.abierto !== false && v.abierto !== 'false' ? 'abierto' : 'invitacion')
  return {
    ok: true,
    valor: {
      hashtagId,
      nombre,
      descripcion: descripcion || null,
      abierto: acceso === 'abierto',
      solicitud: acceso === 'solicitud',
      bienvenida: bienvenida || null,
    },
  }
}

export type DatosEncuesta = { pregunta: string; opciones: string[] }

/** Opción cerrada, como todo lo que se añade a metoo: de 2 a 6 respuestas cortas. */
export function validarEncuesta(v: { pregunta?: unknown; opciones?: unknown }): Resultado<DatosEncuesta> {
  const pregunta = texto(v.pregunta)
  if (pregunta.length < 3) return { ok: false, error: 'Escribe la pregunta.' }
  if (pregunta.length > 200) return { ok: false, error: 'La pregunta es demasiado larga (máximo 200).' }
  const opciones = (Array.isArray(v.opciones) ? v.opciones : []).map(texto).filter(Boolean)
  if (new Set(opciones.map((o) => o.toLowerCase())).size !== opciones.length) return { ok: false, error: 'Hay opciones repetidas.' }
  if (opciones.length < 2 || opciones.length > 6) return { ok: false, error: 'Pon entre 2 y 6 opciones.' }
  if (opciones.some((o) => o.length > 80)) return { ok: false, error: 'Cada opción, como mucho 80 letras.' }
  return { ok: true, valor: { pregunta, opciones } }
}

/** Porcentaje entero de una opción; 0 si aún no ha votado nadie. */
export function porcentaje(votos: number, total: number): number {
  return total > 0 ? Math.round((votos / total) * 100) : 0
}

export type DatosMaterial =
  | { titulo: string; tipo: 'enlace'; url: string }
  | { titulo: string; tipo: 'archivo'; nombre: string; mime: string; tamano: number }

/**
 * Un material es un enlace o un archivo, uno de los dos. Los enlaces solo
 * http(s): un `javascript:` en un enlace que pulsan otros es un ataque.
 */
export function validarMaterial(v: {
  titulo?: unknown
  url?: unknown
  archivo?: { name: string; type: string; size: number } | null
}): Resultado<DatosMaterial> {
  const titulo = texto(v.titulo)
  if (titulo.length < 2) return { ok: false, error: 'Ponle un título.' }
  if (titulo.length > LIMITE_TITULO_MATERIAL) {
    return { ok: false, error: `El título es demasiado largo (máximo ${LIMITE_TITULO_MATERIAL}).` }
  }

  const url = texto(v.url)
  const archivo = v.archivo && v.archivo.size > 0 ? v.archivo : null

  if (url && archivo) return { ok: false, error: 'O un enlace o un archivo, no los dos.' }
  if (!url && !archivo) return { ok: false, error: 'Añade un enlace o un archivo.' }

  if (url) {
    let ok = false
    try {
      const u = new URL(url)
      ok = u.protocol === 'https:' || u.protocol === 'http:'
    } catch {}
    if (!ok) return { ok: false, error: 'El enlace tiene que empezar por https://' }
    return { ok: true, valor: { titulo, tipo: 'enlace', url } }
  }

  if (!(TIPOS_ARCHIVO as readonly string[]).includes(archivo!.type)) {
    return { ok: false, error: 'Solo PDF o imágenes (PNG o JPG).' }
  }
  if (archivo!.size > LIMITE_ARCHIVO) return { ok: false, error: 'El archivo pesa demasiado (máximo 4 MB).' }
  return { ok: true, valor: { titulo, tipo: 'archivo', nombre: archivo!.name, mime: archivo!.type, tamano: archivo!.size } }
}

/**
 * Ruta del archivo en el almacenamiento: dentro de la carpeta del grupo (lo
 * exige la base) y con un nombre sin nada raro. Lo que escribe la persona en el
 * nombre del archivo no puede escaparse de la carpeta.
 */
export function rutaArchivo(grupoId: string, nombre: string, aleatorio: string): string {
  const limpio =
    sinTildes(nombre)
      .toLowerCase()
      .replace(/[^a-z0-9.]+/g, '-')
      .replace(/\.{2,}/g, '.')
      .replace(/^[-.]+|[-.]+$/g, '')
      .slice(-80) || 'archivo'
  return `${grupoId}/${aleatorio}-${limpio}`
}

export type GrupoVisible = {
  id: string
  nombre: string
  descripcion: string | null
  abierto: boolean
  solicitud: boolean
  hashtag_id: string
  tema: string
  organizacion: string
  miembros: number
  soy_miembro: boolean
  soy_dueno: boolean
  pedida: boolean
  sin_leer: boolean
  ultimo_mensaje_en: string | null
}

/**
 * Cómo se reparten en la lista: los tuyos (lo último que se movió primero),
 * los de tus temas, y el resto.
 */
export function repartirGrupos(grupos: GrupoVisible[], misTemas: Set<string>) {
  const porActividad = (a: GrupoVisible, b: GrupoVisible) =>
    (b.ultimo_mensaje_en ?? '').localeCompare(a.ultimo_mensaje_en ?? '') || a.nombre.localeCompare(b.nombre, 'es')
  const mios = grupos.filter((g) => g.soy_miembro).sort(porActividad)
  const deMisTemas = grupos.filter((g) => !g.soy_miembro && misTemas.has(g.hashtag_id)).sort(porActividad)
  const otros = grupos.filter((g) => !g.soy_miembro && !misTemas.has(g.hashtag_id)).sort(porActividad)
  return { mios, deMisTemas, otros }
}
