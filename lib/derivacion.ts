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
