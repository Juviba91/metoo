/**
 * Los formatos de fecha de toda la app, en un sitio y siempre en hora de
 * Madrid.
 *
 * Antes cada pantalla tenía el suyo, y unos sin zona horaria: en el servidor
 * (Vercel, en UTC) salía una hora y en el navegador otra, y el chat de uno a
 * uno agrupaba los mensajes por días de UTC.
 */
const ZONA = 'Europe/Madrid'

const HORA = new Intl.DateTimeFormat('es-ES', { hour: '2-digit', minute: '2-digit', timeZone: ZONA })
const DIA = new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'long', timeZone: ZONA })
const FECHA = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short', year: 'numeric', timeZone: ZONA })
const FECHA_SIN_ANO = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short', timeZone: ZONA })
// en-CA da AAAA-MM-DD: sirve de clave para agrupar por día.
const CLAVE = new Intl.DateTimeFormat('en-CA', { timeZone: ZONA })

type Fecha = string | null | undefined

/**
 * Una fecha vacía o rota da «—» en vez de romper la pantalla: `Intl` lanza un
 * error con una fecha inválida (`toLocaleDateString` escribía «Invalid Date»),
 * y hay fechas que pueden faltar (p. ej. el último acceso de quien nunca entró).
 */
function formatear(formato: Intl.DateTimeFormat, iso: Fecha): string {
  if (!iso) return '—'
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '—' : formato.format(d)
}

/** «09:05» */
export const hora = (iso: Fecha) => formatear(HORA, iso)

/** «Miércoles, 2 de diciembre» (mayúscula solo en la primera letra). */
export function diaLargo(iso: Fecha) {
  const t = formatear(DIA, iso)
  return t.charAt(0).toUpperCase() + t.slice(1)
}

/** «2 dic 2026» */
export const fecha = (iso: Fecha) => formatear(FECHA, iso)

/** «2 dic» */
export const fechaSinAno = (iso: Fecha) => formatear(FECHA_SIN_ANO, iso)

/** «2026-12-02», el día en Madrid: para saber si dos mensajes son del mismo día. */
export const claveDia = (iso: Fecha) => formatear(CLAVE, iso)

/** «ahora», «hace 5m», «hace 3h», «hace 2d»: para el feed. */
export function haceTiempo(iso: string, ahora = Date.now()): string {
  const minutos = Math.floor((ahora - Date.parse(iso)) / 60000)
  if (minutos < 1) return 'ahora'
  if (minutos < 60) return `hace ${minutos}m`
  const horas = Math.floor(minutos / 60)
  if (horas < 24) return `hace ${horas}h`
  return `hace ${Math.floor(horas / 24)}d`
}
