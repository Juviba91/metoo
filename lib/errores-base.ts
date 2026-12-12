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
