/** El informe de actividad de una asociación (`informe_asociacion`, migración 20261213). */
export type MesInforme = {
  mes: string
  nuevas_personas: number
  mensajes: number
  personas_que_escriben: number
  encuentros: number
  asistentes: number
}

export type Informe = {
  grupos_activos: number
  personas_ahora: number
  equipo: number
  meses: MesInforme[]
  por_tema: { tema: string; personas: number }[]
  encuestas: number
  votos: number
}

/** Por defecto, los últimos 12 meses completos más el actual. */
export function periodoPorDefecto(hoy = new Date()): { desde: string; hasta: string } {
  const desde = new Date(Date.UTC(hoy.getUTCFullYear(), hoy.getUTCMonth() - 11, 1))
  return { desde: desde.toISOString().slice(0, 10), hasta: hoy.toISOString().slice(0, 10) }
}

/** «2026-12» → «dic 2026». */
export function nombreMes(mes: string): string {
  const [y, m] = mes.split('-').map(Number)
  const nombres = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']
  return `${nombres[m - 1] ?? '?'} ${y}`
}

export function totales(meses: MesInforme[]) {
  return meses.reduce(
    (t, m) => ({
      nuevas_personas: t.nuevas_personas + m.nuevas_personas,
      mensajes: t.mensajes + m.mensajes,
      encuentros: t.encuentros + m.encuentros,
      asistentes: t.asistentes + m.asistentes,
    }),
    { nuevas_personas: 0, mensajes: 0, encuentros: 0, asistentes: 0 },
  )
}
