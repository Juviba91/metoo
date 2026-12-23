import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { todasLasFilas } from '@/lib/todas-las-filas'

/** Como la API: nunca más de 1.000 filas por petición. */
const tabla = (n: number) => {
  const pedidas: number[] = []
  return {
    pedidas,
    pagina: async (desde: number, hasta: number) => {
      pedidas.push(desde)
      const filas = Array.from({ length: n }, (_, i) => i)
      return { data: filas.slice(desde, Math.min(hasta + 1, desde + 1000)), error: null }
    },
  }
}

describe('todasLasFilas', () => {
  it('trae todas aunque pasen de mil, sin repetir ni saltarse ninguna', async () => {
    const t = tabla(2500)
    const { data } = await todasLasFilas(t.pagina)
    expect(data).toHaveLength(2500)
    expect(new Set(data).size).toBe(2500)
  })

  it('con pocas filas hace una sola petición', async () => {
    const t = tabla(14)
    await todasLasFilas(t.pagina)
    expect(t.pedidas).toEqual([0])
  })

  it('mil justas también terminan', async () => {
    expect((await todasLasFilas(tabla(1000).pagina)).data).toHaveLength(1000)
  })

  it('si falla, data es null, como en una consulta normal', async () => {
    expect(await todasLasFilas(async () => ({ data: null, error: { message: 'x' } }))).toEqual({ data: null })
  })

  it('el admin no vuelve a pedir más de mil filas de golpe', () => {
    for (const p of ['app/admin/page.tsx', 'app/admin/mensajes/page.tsx']) {
      expect(readFileSync(p, 'utf8')).not.toMatch(/\.limit\(\d{4,}\)/)
    }
  })
})
