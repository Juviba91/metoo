import type { AsociacionPublica } from '@/lib/asociaciones'

/**
 * Las asociaciones que acompañan en mis temas, las que más coinciden primero.
 * Es lo que se enseña en Inicio a quien busca apoyo: si no hay voluntario en su
 * tema, que al menos sepa que hay una asociación con grupo.
 */
export function asociacionesDeMisTemas(todas: AsociacionPublica[], misTemas: string[], maximo = 3): AsociacionPublica[] {
  const mios = new Set(misTemas)
  return todas
    .map((a) => ({ a, n: a.temas.filter((t) => mios.has(t.slug)).length }))
    .filter((x) => x.n > 0)
    .sort((x, y) => y.n - x.n || y.a.grupos.length - x.a.grupos.length || x.a.nombre.localeCompare(y.a.nombre, 'es'))
    .slice(0, maximo)
    .map((x) => x.a)
}

/**
 * Para quien acompaña: las asociaciones de sus temas que buscan voluntarios.
 * Es la otra cara de lo de arriba: una asociación también necesita gente que
 * lo haya vivido.
 */
export function asociacionesQueBuscanVoluntarios(todas: AsociacionPublica[], misTemas: string[], maximo = 3): AsociacionPublica[] {
  const mios = new Set(misTemas)
  return todas.filter((a) => a.busca_voluntarios && a.temas.some((t) => mios.has(t.slug))).slice(0, maximo)
}

export type EncuentroDeTema = AsociacionPublica['encuentros'][number] & { asociacion: { slug: string; nombre: string } }

/**
 * Los próximos encuentros abiertos de las asociaciones de mis temas, el más
 * cercano primero. Solo los abiertos (los de un grupo no salen en la vista).
 */
export function proximosEncuentrosDeTemas(
  todas: AsociacionPublica[],
  misTemas: string[],
  ahora = new Date(),
  maximo = 3,
): EncuentroDeTema[] {
  const mios = new Set(misTemas)
  return todas
    .filter((a) => a.temas.some((t) => mios.has(t.slug)))
    .flatMap((a) => a.encuentros.map((e) => ({ ...e, asociacion: { slug: a.slug, nombre: a.nombre } })))
    .filter((e) => new Date(e.empieza_en) > ahora)
    .sort((x, y) => x.empieza_en.localeCompare(y.empieza_en))
    .slice(0, maximo)
}

/** Cuántas asociaciones hay por tema (slug → número), para el alta y las guías. */
export function asociacionesPorTema(todas: { temas: { slug: string }[] }[]): Record<string, number> {
  const cuenta: Record<string, number> = {}
  for (const a of todas) for (const t of a.temas) cuenta[t.slug] = (cuenta[t.slug] ?? 0) + 1
  return cuenta
}
