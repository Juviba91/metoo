import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createSupabaseMock } from './helpers/supabase-mock'

const state: { mock: ReturnType<typeof createSupabaseMock> } = { mock: createSupabaseMock() }
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => state.mock.client,
  getUser: async () => state.mock.user,
}))
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))

const { asociacionesPublicas, asociacionPublica, ordenarParaPortada } = await import('@/lib/asociaciones-publicas')

const BASICA = {
  slug: 'siette', nombre: 'Siette', nombre_legal: null, cif: null, web: null, email_contacto: null,
  descripcion: null, verificada_en: null, temas: [], grupos: [], recursos: [], encuentros: [],
}

beforeEach(() => {
  vi.restoreAllMocks()
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

describe('las asociaciones siguen saliendo aunque falle una columna nueva', () => {
  it('si la consulta completa falla, repite con las de siempre, rellena lo que falta y lo anota', async () => {
    state.mock = createSupabaseMock({
      responses: {
        'asociaciones_publicas.select': [
          { error: { message: 'permission denied for function respuesta_calculada' } },
          { data: [BASICA] },
        ],
      },
    })
    const r = await asociacionesPublicas()
    expect(r.map((a) => a.slug)).toEqual(['siette'])
    expect(r[0]).toMatchObject({ logo_url: null, seguidores: 0, busca_voluntarios: false, respuesta_calculada: null })
    expect(console.error).toHaveBeenCalledWith('asociaciones_publicas failed:', expect.stringContaining('permission denied'))
  })

  it('una sola ficha, igual', async () => {
    state.mock = createSupabaseMock({
      responses: { 'asociaciones_publicas.select': [{ error: { message: 'x' } }, { data: BASICA }] },
    })
    expect((await asociacionPublica('siette'))?.nombre).toBe('Siette')
  })

  it('si falla también la básica, lista vacía (y anotado), no una excepción', async () => {
    state.mock = createSupabaseMock({
      responses: { 'asociaciones_publicas.select': { error: { message: 'caída' } } },
    })
    expect(await asociacionesPublicas()).toEqual([])
    expect(console.error).toHaveBeenCalledTimes(2)
  })

  it('sin errores, una sola consulta', async () => {
    state.mock = createSupabaseMock({ responses: { 'asociaciones_publicas.select': { data: [BASICA] } } })
    await asociacionesPublicas()
    expect(state.mock.calls.filter((c) => c.table === 'asociaciones_publicas')).toHaveLength(1)
  })
})

describe('orden de la portada', () => {
  it('con logo primero; dentro de cada grupo, por nombre', () => {
    const r = ordenarParaPortada([
      { nombre: 'Zeta', logo_url: 'https://x/z.png' },
      { nombre: 'Álamo', logo_url: null },
      { nombre: 'Beta', logo_url: 'https://x/b.png' },
      { nombre: 'Alfa', logo_url: null },
    ])
    expect(r.map((a) => a.nombre)).toEqual(['Beta', 'Zeta', 'Álamo', 'Alfa'])
  })
})

describe('la portada se refresca al cambiar una asociación', () => {
  it('la acción de la asociación revalida «/»', async () => {
    const { revalidatePath } = await import('next/cache')
    state.mock = createSupabaseMock({
      user: { id: 'org-1' },
      responses: { 'organizaciones.select': { data: { profile_id: 'org-1', nombre: 'Siette', slug: 'siette', estado: 'aprobada' } } },
      rpc: { actualizar_asociacion_extra: { data: null } },
    })
    const { actualizarFichaExtra } = await import('@/app/dashboard/asociacion/actions')
    const r = await actualizarFichaExtra({ buscaVoluntarios: true, urlColabora: '', respuesta: '' })
    expect(r).toEqual({ success: true })
    expect(revalidatePath).toHaveBeenCalledWith('/')
  })
})
