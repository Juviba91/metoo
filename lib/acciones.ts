/**
 * Lo común a las server actions.
 *
 * `ResultadoAccion` es lo que devuelven casi todas: `success` si salió bien,
 * `error` con un mensaje para la persona si no. Antes cada fichero escribía el
 * tipo a mano (27 veces) o se declaraba su propio `Res`.
 */
export type ResultadoAccion = { success?: boolean; error?: string }

/**
 * Los errores que lanzan las funciones de la base (`RAISE EXCEPTION '…'`) ya
 * vienen en español y escritos para la persona: se enseñan tal cual. Lo demás
 * (restricciones, errores de Postgres en inglés) se cambia por un mensaje
 * genérico, que no tiene por qué ver nadie.
 */
export function mensajeDe(error: { message?: string } | null, porDefecto: string): string {
  const m = error?.message ?? ''
  return /^[A-ZÁÉÍÓÚ¿]/.test(m) && !m.includes('violates') && m.length < 120 ? m : porDefecto
}
