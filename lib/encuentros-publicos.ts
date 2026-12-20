import type { AsociacionPublica } from '@/lib/asociaciones'
import { provinciaDeSlug, slugProvincia } from '@/lib/provincias'

/**
 * Los encuentros abiertos de todas las asociaciones, para las páginas
 * públicas «Encuentros de apoyo en <provincia>». Solo lo que ya sale en las
 * fichas (sin la dirección, que solo ve quien se apunta). La provincia es la
 * de la asociación.
 */
export type EncuentroPublico = AsociacionPublica['encuentros'][number] & {
  asociacion: { slug: string; nombre: string; provincia: string | null }
  temas: string[]
}

export function encuentrosPublicos(todas: AsociacionPublica[], ahora = new Date()): EncuentroPublico[] {
  return todas
    .flatMap((a) =>
      a.encuentros.map((e) => ({
        ...e,
        asociacion: { slug: a.slug, nombre: a.nombre, provincia: a.provincia },
        temas: a.temas.map((t) => t.label),
      })),
    )
    .filter((e) => new Date(e.empieza_en) > ahora)
    .sort((x, y) => x.empieza_en.localeCompare(y.empieza_en))
}

/**
 * Para una provincia: los de sus asociaciones, y aparte los online de otras
 * (a una videollamada se va desde cualquier sitio). Null si la provincia no
 * existe o no tiene ninguno propio: sin página vacía.
 */
export function encuentrosDeProvincia(
  todos: EncuentroPublico[],
  slug: string,
): { provincia: string; aqui: EncuentroPublico[]; online: EncuentroPublico[] } | null {
  const provincia = provinciaDeSlug(slug)
  if (!provincia) return null
  const aqui = todos.filter((e) => e.asociacion.provincia === provincia)
  if (aqui.length === 0) return null
  const online = todos.filter((e) => e.asociacion.provincia !== provincia && e.modalidad === 'online')
  return { provincia, aqui, online }
}

/** Las provincias con algún encuentro, con su ruta (para los enlaces y el sitemap). */
export function provinciasConEncuentros(todos: EncuentroPublico[]): { provincia: string; ruta: string }[] {
  return [...new Set(todos.map((e) => e.asociacion.provincia).filter((p): p is string => Boolean(p)))]
    .sort((a, b) => a.localeCompare(b, 'es'))
    .map((provincia) => ({ provincia, ruta: `/encuentros/${slugProvincia(provincia)}` }))
}
