/**
 * Los motivos de un reporte, los mismos en el chat de uno a uno y en los
 * grupos. El de riesgo va primero y, al elegirlo, se enseña el 112.
 */
export const MOTIVO_RIESGO = 'Puede estar en riesgo (su vida o la de otra persona)'

export const MOTIVOS_REPORTE = [
  MOTIVO_RIESGO,
  'Contenido inapropiado',
  'Acoso o amenazas',
  'Información falsa o engañosa',
  'Comportamiento abusivo',
  'Publicidad o spam',
  'Otro',
] as const

/** Un motivo de la lista, y «Otro» solo con explicación. */
export function validarReporte(motivo: string, descripcion?: string): string | null {
  if (!(MOTIVOS_REPORTE as readonly string[]).includes(motivo)) return 'Elige un motivo.'
  if (motivo === 'Otro' && !descripcion?.trim()) return 'Cuéntanos el motivo.'
  return null
}
