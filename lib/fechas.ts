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

/** «09:05» */
export const hora = (iso: string) => HORA.format(new Date(iso))

/** «Miércoles, 2 de diciembre» (mayúscula solo en la primera letra). */
export function diaLargo(iso: string) {
  const t = DIA.format(new Date(iso))
  return t.charAt(0).toUpperCase() + t.slice(1)
}

/** «2 dic 2026» */
export const fecha = (iso: string) => FECHA.format(new Date(iso))

/** «2 dic» */
export const fechaSinAno = (iso: string) => FECHA_SIN_ANO.format(new Date(iso))

/** «2026-12-02», el día en Madrid: para saber si dos mensajes son del mismo día. */
export const claveDia = (iso: string) => CLAVE.format(new Date(iso))

/** «ahora», «hace 5m», «hace 3h», «hace 2d»: para el feed. */
export function haceTiempo(iso: string, ahora = Date.now()): string {
  const minutos = Math.floor((ahora - Date.parse(iso)) / 60000)
  if (minutos < 1) return 'ahora'
  if (minutos < 60) return `hace ${minutos}m`
  const horas = Math.floor(minutos / 60)
  if (horas < 24) return `hace ${horas}h`
  return `hace ${Math.floor(horas / 24)}d`
}
