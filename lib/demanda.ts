/**
 * Cuánta gente busca apoyo en los temas de una asociación, para decidir dónde
 * crear un grupo. Solo cifras: nunca quién es.
 *
 * Con comunidades pequeñas, «1 persona» o «2 personas» puede bastar para
 * reconocer a alguien de la zona, así que por debajo de `MINIMO_VISIBLE` no se
 * da el número exacto.
 */
export const MINIMO_VISIBLE = 3

export type FilaTema = { id: string; label: string; personas: number }

export type DemandaTema = { id: string; tema: string; personas: number }

/** De `temas_con_actividad` (las personas del lado contrario, para una asociación quien busca) a los temas de la asociación. */
export function demandaEnTemas(filas: FilaTema[], temasDeLaAsociacion: Iterable<string>): DemandaTema[] {
  const suyos = new Set(temasDeLaAsociacion)
  return filas
    .filter((f) => suyos.has(f.id))
    .map((f) => ({ id: f.id, tema: f.label, personas: f.personas }))
    .sort((a, b) => b.personas - a.personas || a.tema.localeCompare(b.tema, 'es'))
}

export function textoPersonas(personas: number): string {
  if (personas <= 0) return 'Nadie por ahora'
  if (personas < MINIMO_VISIBLE) return `Menos de ${MINIMO_VISIBLE} personas`
  return `${personas} personas`
}
