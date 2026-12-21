/**
 * Pantalla de arranque de la app instalada en iPhone.
 *
 * Android la saca solo del manifiesto (logo sobre `background_color`). iOS no:
 * sin una imagen por tamaño de pantalla (`apple-touch-startup-image`) enseña un
 * blanco liso desde que tocas el icono hasta que llega el primer byte, que es
 * justo cuando parece que la app no responde. Cada imagen la genera
 * `app/apple-splash/[size]/route.tsx`: el logo, centrado, sobre blanco.
 *
 * Los tamaños son los de los iPhone en vertical (pantalla en puntos × escala).
 * iOS solo usa una imagen si coincide EXACTAMENTE con la pantalla.
 */
const PANTALLAS: { ancho: number; alto: number; escala: number }[] = [
  { ancho: 440, alto: 956, escala: 3 }, // 16 Pro Max
  { ancho: 402, alto: 874, escala: 3 }, // 16 Pro
  { ancho: 430, alto: 932, escala: 3 }, // 14/15 Pro Max, 15 Plus, 16 Plus
  { ancho: 393, alto: 852, escala: 3 }, // 14 Pro, 15, 15 Pro, 16
  { ancho: 428, alto: 926, escala: 3 }, // 12/13 Pro Max, 14 Plus
  { ancho: 390, alto: 844, escala: 3 }, // 12, 13, 14, 12/13 Pro
  { ancho: 375, alto: 812, escala: 3 }, // X, XS, 11 Pro, 12/13 mini
  { ancho: 414, alto: 896, escala: 3 }, // XS Max, 11 Pro Max
  { ancho: 414, alto: 896, escala: 2 }, // XR, 11
  { ancho: 414, alto: 736, escala: 3 }, // 6/7/8 Plus
  { ancho: 375, alto: 667, escala: 2 }, // 6/7/8, SE 2 y 3
  { ancho: 320, alto: 568, escala: 2 }, // SE 1
]

export type TamanoSplash = { clave: string; ancho: number; alto: number; media: string }

export const TAMANOS_SPLASH: TamanoSplash[] = PANTALLAS.map((p) => {
  const ancho = p.ancho * p.escala
  const alto = p.alto * p.escala
  return {
    clave: `${ancho}x${alto}`,
    ancho,
    alto,
    media: `(device-width: ${p.ancho}px) and (device-height: ${p.alto}px) and (-webkit-device-pixel-ratio: ${p.escala}) and (orientation: portrait)`,
  }
})

/** Solo se generan los tamaños de la lista: la ruta no es una fábrica de imágenes a medida. */
export function tamanoSplash(clave: string): TamanoSplash | null {
  return TAMANOS_SPLASH.find((t) => t.clave === clave) ?? null
}
