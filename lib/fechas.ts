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

/**
 * Una fecha y una hora escritas en Madrid («2026-12-18», «18:30») al instante
 * en UTC. Lo usa el formulario de encuentros: el servidor está en UTC y, sin
 * esto, una charla a las 18:30 se guardaba a las 19:30 o a las 20:30 según la
 * época del año. Devuelve null si no es una fecha de verdad.
 */
export function deMadrid(fecha: string, horaTexto: string): string | null {
  const f = /^(\d{4})-(\d{2})-(\d{2})$/.exec(fecha)
  const h = /^(\d{2}):(\d{2})$/.exec(horaTexto)
  if (!f || !h) return null
  const [y, m, d, hh, mm] = [...f.slice(1), ...h.slice(1)].map(Number)
  if (m < 1 || m > 12 || d < 1 || d > 31 || hh > 23 || mm > 59) return null
  const comoUtc = Date.UTC(y, m - 1, d, hh, mm)
  // Lo que marca el reloj de Madrid en ese instante, para saber el desfase.
  const partes = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: ZONA,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(new Date(comoUtc))
      .map((p) => [p.type, p.value]),
  )
  const enMadrid = Date.UTC(+partes.year, +partes.month - 1, +partes.day, +partes.hour, +partes.minute)
  const instante = new Date(comoUtc - (enMadrid - comoUtc))
  // Una fecha imposible (31 de febrero) se desplaza: se rechaza.
  return claveDia(instante.toISOString()) === fecha ? instante.toISOString() : null
}

/** «Jueves, 18 de diciembre · 18:30» */
export function cuandoEs(iso: Fecha): string {
  return `${diaLargo(iso)} · ${hora(iso)}`
}
