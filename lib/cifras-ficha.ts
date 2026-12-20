/** Las cifras de la ficha de una asociación (`cifras_ficha`, migración 20261221). */
export type CifrasFicha = {
  visitas: number
  clics_web: number
  clics_colabora: number
  seguidores_nuevos: number
  seguidores: number
  conversaciones: number
}

/** Las filas que se enseñan, en orden. Solo números: nunca quién. */
export function filasCifras(c: CifrasFicha): { etiqueta: string; valor: number }[] {
  return [
    { etiqueta: 'Visitas a la ficha', valor: c.visitas },
    { etiqueta: 'Personas que os han escrito', valor: c.conversaciones },
    { etiqueta: 'Nuevos seguidores', valor: c.seguidores_nuevos },
    { etiqueta: 'Clics a vuestra web', valor: c.clics_web },
    { etiqueta: 'Clics en «Colabora»', valor: c.clics_colabora },
  ]
}

/** Los últimos `dias` días, hoy incluido, en fechas ISO (AAAA-MM-DD). */
export function ultimosDias(dias: number, hoy = new Date()): { desde: string; hasta: string } {
  const desde = new Date(hoy.getTime() - (dias - 1) * 86_400_000)
  return { desde: desde.toISOString().slice(0, 10), hasta: hoy.toISOString().slice(0, 10) }
}
