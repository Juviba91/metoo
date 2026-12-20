import { describe, it, expect, vi, beforeEach } from 'vitest'
import { readFileSync } from 'node:fs'
import { createSupabaseMock, type MockSpec } from './helpers/supabase-mock'
import { modalidadValida, provinciaValida, PROVINCIAS } from '@/lib/provincias'

const state: { mock: ReturnType<typeof createSupabaseMock> } = { mock: createSupabaseMock() }
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => state.mock.client,
  getUser: async () => state.mock.user,
}))
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))

const { seguirAsociacion } = await import('@/app/asociaciones/actions')

function setup(spec: MockSpec) {
  state.mock = createSupabaseMock({ user: { id: 'persona-1' }, ...spec, responses: { ...spec.responses } })
  return state.mock
}

beforeEach(() => vi.clearAllMocks())

describe('provincia y modalidad', () => {
  it('solo valen las de la lista', () => {
    expect(PROVINCIAS).toHaveLength(52)
    expect(provinciaValida('Barcelona')).toBe('Barcelona')
    expect(provinciaValida('Narnia')).toBeNull()
    expect(modalidadValida('ambas')).toBe('ambas')
    expect(modalidadValida('a distancia')).toBeNull()
  })
})

describe('seguir a una asociación', () => {
  it('una persona la sigue: se apunta a sí misma', async () => {
    const mock = setup({
      responses: {
        // Primero «¿soy una asociación?» (no) y luego la asociación por su slug.
        'organizaciones.select': [{ data: null }, { data: { profile_id: 'org-1' } }],
      },
    })

    const res = await seguirAsociacion('siette', true)

    expect(res).toEqual({ success: true })
    expect(mock.payloadOf('asociacion_seguidores', 'upsert')).toEqual({ organizacion_id: 'org-1', profile_id: 'persona-1' })
  })

  it('una asociación no sigue a otras', async () => {
    const mock = setup({
      responses: { 'organizaciones.select': { data: { profile_id: 'persona-1', nombre: 'X', slug: 'x', estado: 'aprobada' } } },
    })

    const res = await seguirAsociacion('siette', true)

    expect(res.error).toMatch(/no sigue/)
    expect(mock.didCall('asociacion_seguidores', 'upsert')).toBe(false)
  })

  it('sin sesión, pide entrar', async () => {
    setup({ user: null })
    expect((await seguirAsociacion('siette', true)).error).toMatch(/Entra/)
  })
})

describe('la base: seguidores', () => {
  const sql = readFileSync('supabase/migrations/20261220_asociaciones_logo_seguir.sql', 'utf8')

  it('cada persona ve solo a quién sigue ella: la asociación no ve la lista', () => {
    expect(sql).toMatch(/CREATE POLICY seguidores_select[\s\S]*USING \(profile_id = \(select auth\.uid\(\)\)\)/)
  })

  it('el logo solo puede ser un archivo de la carpeta de la propia asociación', () => {
    expect(sql).toMatch(/\/storage\/v1\/object\/public\/logos\/' \|\| v_uid \|\| '\/%'/)
  })
})
