import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createSupabaseMock, type MockSpec } from './helpers/supabase-mock'

const state: { mock: ReturnType<typeof createSupabaseMock> } = { mock: createSupabaseMock() }
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => state.mock.client,
  getUser: async () => state.mock.user,
}))

const { leerPosts } = await import('@/lib/feed-servidor')

const post = (id: string, autor: string) => ({
  id,
  content: 'hola',
  created_at: '2026-12-20T10:00:00Z',
  author_id: autor,
  author: { alias: autor },
  post_hashtags: [],
  post_reactions: [],
})

function setup(spec: MockSpec) {
  state.mock = createSupabaseMock({ user: { id: 'yo' }, ...spec, responses: { ...spec.responses } })
  return state.mock
}

beforeEach(() => vi.clearAllMocks())

describe('feed y asociaciones', () => {
  it('los posts de una asociación aprobada llevan su ficha; los de personas, no', async () => {
    setup({
      responses: {
        'posts.select': { data: [post('p1', 'org-1'), post('p2', 'ana')] },
        'organizaciones.select': { data: [{ profile_id: 'org-1', slug: 'siette', nombre: 'Siette', logo_url: null }] },
      },
    })

    const posts = await leerPosts({ desde: 0, cuantos: 20, tag: null, ocultos: [] })

    expect(posts.find((p) => p.id === 'p1')?.asociacion).toEqual({ slug: 'siette', nombre: 'Siette', logo_url: null })
    expect(posts.find((p) => p.id === 'p2')?.asociacion).toBeNull()
  })

  it('«Siguiendo» sin seguir a nadie no trae nada (ni consulta)', async () => {
    const mock = setup({ responses: { 'posts.select': { data: [post('p1', 'ana')] } } })

    expect(await leerPosts({ desde: 0, cuantos: 20, tag: null, ocultos: [], deAutores: [] })).toEqual([])
    expect(mock.didCall('posts', 'select')).toBe(false)
  })

  it('«Siguiendo» filtra por las asociaciones que sigues', async () => {
    const mock = setup({ responses: { 'posts.select': { data: [] } } })

    await leerPosts({ desde: 0, cuantos: 20, tag: null, ocultos: [], deAutores: ['org-1'] })

    expect(mock.filtros).toContainEqual({ table: 'posts', metodo: 'in', args: ['author_id', ['org-1']] })
  })
})
