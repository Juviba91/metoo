/**
 * El aspecto de los campos de formulario, el mismo en toda la app. Había siete
 * variantes del mismo estilo (márgenes de 12, 10 y 8 px, fondos distintos).
 * Los casos con forma propia (el campo del chat, el buscador, el código de
 * seis cifras) parten de aquí.
 */
export const CAMPO =
  'w-full rounded-lg border border-border bg-background px-4 py-3 text-sm outline-none focus:border-ring focus:ring-2 focus:ring-ring/20'

/** Igual, para texto de varias líneas. */
export const AREA = `${CAMPO} resize-none`
