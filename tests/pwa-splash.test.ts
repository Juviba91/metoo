import { describe, it, expect } from 'vitest'
import { TAMANOS_SPLASH, tamanoSplash } from '@/lib/pwa-splash'

describe('imágenes de arranque de iPhone', () => {
  it('cada tamaño es la pantalla en puntos por su escala, y la media-query dice lo mismo', () => {
    const t = tamanoSplash('1179x2556')!
    expect(t).toMatchObject({ ancho: 1179, alto: 2556 })
    expect(t.media).toContain('(device-width: 393px)')
    expect(t.media).toContain('(device-height: 852px)')
    expect(t.media).toContain('(-webkit-device-pixel-ratio: 3)')
  })

  it('no hay dos con la misma clave (la 414×896 existe a @2 y a @3)', () => {
    const claves = TAMANOS_SPLASH.map((t) => t.clave)
    expect(new Set(claves).size).toBe(claves.length)
    expect(claves).toEqual(expect.arrayContaining(['828x1792', '1242x2688']))
  })

  it('solo se generan los tamaños de la lista', () => {
    expect(tamanoSplash('10000x10000')).toBeNull()
    expect(tamanoSplash('../etc/passwd')).toBeNull()
  })
})
