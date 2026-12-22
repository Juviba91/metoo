/** Lo máximo que devuelve la API de Supabase por petición (su valor por defecto). */
const POR_PAGINA = 1000

/**
 * Todas las filas de una consulta, por páginas.
 *
 * Un `.limit(20000)` no trae 20.000: la API corta en 1.000 sin dar error, y los
 * recuentos del admin se habrían quedado cortos sin que nada lo dijera.
 *
 * La consulta tiene que llevar un orden que no empate (termina en la clave), o
 * entre página y página podrían repetirse o saltarse filas. Si falla devuelve
 * lo mismo que una consulta fallida: `data` null.
 */
export async function todasLasFilas<T>(
  pagina: (desde: number, hasta: number) => PromiseLike<{ data: T[] | null; error: unknown }>,
): Promise<{ data: T[] | null }> {
  const filas: T[] = []
  for (let desde = 0; ; desde += POR_PAGINA) {
    const { data, error } = await pagina(desde, desde + POR_PAGINA - 1)
    if (error || !data) return { data: null }
    filas.push(...data)
    if (data.length < POR_PAGINA) return { data: filas }
  }
}
