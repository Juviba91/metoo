import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { ultimosMensajes } from '@/lib/mensajes-servidor'

/** Una tabla de mensajes que, como la API de Supabase, nunca devuelve más de 1.000 filas. */
function baseCon(total: number) {
  const filas = Array.from({ length: total }, (_, i) => ({ id: `m${i}`, created_at: new Date(i * 1000).toISOString() }))
  let orden = filas
  let tope = 1000
  const q = {
    select: () => q,
    eq: () => q,
    order: (_c: string, { ascending }: { ascending: boolean }) => {
      orden = ascending ? filas : [...filas].reverse()
      return q
    },
    limit: (n: number) => {
      tope = Math.min(n, 1000)
      return q
    },
    then: (ok: (v: unknown) => unknown) => Promise.resolve({ data: orden.slice(0, tope) }).then(ok),
  }
  return { from: () => q } as unknown as Parameters<typeof ultimosMensajes>[0]
}

describe('mensajes al abrir un chat', () => {
  it('en una conversación larguísima salen los últimos, y en orden', async () => {
    const m = await ultimosMensajes(baseCon(1500), 'c1')
    expect(m.at(-1)?.id).toBe('m1499')
    expect(m[0].id).toBe('m1200')
    expect(m).toHaveLength(300)
  })

  it('en una corta salen todos', async () => {
    const m = await ultimosMensajes(baseCon(3), 'c1')
    expect(m.map((x) => x.id)).toEqual(['m0', 'm1', 'm2'])
  })

  it('la página del chat los pide por aquí, no por su cuenta', () => {
    const src = readFileSync('app/dashboard/chat/[connectionId]/page.tsx', 'utf8')
    expect(src).toContain('ultimosMensajes(')
    expect(src).not.toContain("from('messages')")
  })

  it('el chat con el equipo también pide los últimos, no los primeros', () => {
    for (const p of ['app/dashboard/equipo/page.tsx', 'app/admin/mensajes/[id]/page.tsx']) {
      const src = readFileSync(p, 'utf8')
      expect(src).toContain("order('creado_en', { ascending: false })")
      expect(src).toContain('.reverse()')
    }
  })
})
