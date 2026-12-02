/**
 * Grupos de organizaciones (migración 20261202).
 *
 * Una organización verificada crea grupos de un tema; dentro, la gente habla
 * entre sí y comparte material. La organización ve quién está y todo lo que se
 * escribe, y aprueba el material antes de que lo vean los demás. Lo que aquí
 * hay es lo que no depende de la base: validaciones y textos.
 */

export const LIMITE_MENSAJE_GRUPO = 2000
export const LIMITE_NOMBRE_GRUPO = 80
export const LIMITE_DESCRIPCION_GRUPO = 500
export const LIMITE_TITULO_MATERIAL = 120
/** Lo mismo que el almacenamiento (`file_size_limit`) y por debajo del de Vercel. */
export const LIMITE_ARCHIVO = 4 * 1024 * 1024
export const TIPOS_ARCHIVO = ['application/pdf', 'image/png', 'image/jpeg'] as const

export const MOTIVOS_REPORTE_GRUPO = [
  'Puede estar en riesgo (su vida o la de otra persona)',
  'Contenido inapropiado',
  'Acoso o amenazas',
  'Información falsa o engañosa',
  'Publicidad o spam',
  'Otro',
] as const

/**
 * Lo que se acepta al entrar. Va en la pantalla, con casilla, y la base apunta
 * cuándo (`grupo_miembros.consentimiento_en`). Si cambia de fondo, cambia
 * también la política de privacidad.
 */
export function textoConsentimiento(organizacion: string): string[] {
  return [
    `${organizacion} modera este grupo: ve quién está y todo lo que se escribe, también los mensajes que oculte.`,
    'Las demás personas del grupo verán tu alias, tus mensajes y el material que compartas.',
    'Lo que subas no lo verá nadie más hasta que la organización lo apruebe.',
    'Puedes salir cuando quieras. Si te das de baja de metoo, se borran tus mensajes en los grupos.',
  ]
}

export type Resultado<T> = { ok: true; valor: T } | { ok: false; error: string }

function texto(v: unknown): string {
  return typeof v === 'string' ? v.trim() : ''
}

export function validarMensajeGrupo(v: unknown): Resultado<string> {
  const valor = texto(v)
  if (!valor) return { ok: false, error: 'Escribe un mensaje.' }
  if (valor.length > LIMITE_MENSAJE_GRUPO) {
    return { ok: false, error: `El mensaje es demasiado largo (máximo ${LIMITE_MENSAJE_GRUPO} caracteres).` }
  }
  return { ok: true, valor }
}

export type DatosGrupo = { hashtagId: string; nombre: string; descripcion: string | null; abierto: boolean }

export function validarGrupo(v: { hashtagId?: unknown; nombre?: unknown; descripcion?: unknown; abierto?: unknown }): Resultado<DatosGrupo> {
  const hashtagId = texto(v.hashtagId)
  const nombre = texto(v.nombre)
  const descripcion = texto(v.descripcion)
  if (!hashtagId) return { ok: false, error: 'Elige el tema del grupo.' }
  if (nombre.length < 3) return { ok: false, error: 'El nombre necesita al menos 3 letras.' }
  if (nombre.length > LIMITE_NOMBRE_GRUPO) return { ok: false, error: `El nombre es demasiado largo (máximo ${LIMITE_NOMBRE_GRUPO}).` }
  if (descripcion.length > LIMITE_DESCRIPCION_GRUPO) {
    return { ok: false, error: `La descripción es demasiado larga (máximo ${LIMITE_DESCRIPCION_GRUPO}).` }
  }
  return { ok: true, valor: { hashtagId, nombre, descripcion: descripcion || null, abierto: v.abierto !== false && v.abierto !== 'false' } }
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
    nombre
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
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
  hashtag_id: string
  tema: string
  organizacion: string
  miembros: number
  soy_miembro: boolean
  soy_dueno: boolean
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
