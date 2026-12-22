import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createSupabaseMock, type MockSpec } from './helpers/supabase-mock'

const state: { mock: ReturnType<typeof createSupabaseMock> } = {
  mock: createSupabaseMock(),
}

vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => state.mock.client,
  getUser: async () => state.mock.user,
}))

// `redirect()` corta la ejecución lanzando: se imita para poder comprobar que
// la acción no sigue adelante después de redirigir.
class RedirectError extends Error {
  constructor(public destino: string) {
    super('NEXT_REDIRECT')
  }
}
vi.mock('next/navigation', () => ({
  redirect: (destino: string) => {
    throw new RedirectError(destino)
  },
}))
vi.mock('next/headers', () => ({ headers: async () => new Map() }))

const almacen: { archivos: Record<string, string[]>; borrados: string[]; falla: boolean } = { archivos: {}, borrados: [], falla: false }
vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: () => ({
    storage: {
      from: (bucket: string) => ({
        list: async (carpeta: string) => {
          if (almacen.falla) throw new Error('sin red')
          return { data: (almacen.archivos[`${bucket}/${carpeta}`] ?? []).map((name) => ({ name })), error: null }
        },
        remove: async (rutas: string[]) => {
          almacen.borrados.push(...rutas.map((r) => `${bucket}/${r}`))
          return { error: null }
        },
      }),
    },
  }),
}))

const { deleteAccount } = await import('@/app/auth/actions')

function setup(spec: MockSpec = {}) {
  state.mock = createSupabaseMock({ user: { id: 'user-1' }, ...spec })
  return state.mock
}

beforeEach(() => {
  vi.clearAllMocks()
  almacen.archivos = { 'logos/user-1': ['a.png'], 'publicaciones/user-1': ['b.jpg', 'c.jpg'], 'logos/otra': ['z.png'] }
  almacen.borrados = []
  almacen.falla = false
})

describe('deleteAccount', () => {
  it('borra la cuenta llamando a la función de la base de datos', async () => {
    const mock = setup()

    await expect(deleteAccount()).rejects.toThrow('NEXT_REDIRECT')

    expect(mock.rpcCalls.map((c) => c.name)).toContain('eliminar_mi_cuenta')
  })

  it('cierra la sesión, porque la cookie sobrevive al borrado del usuario', async () => {
    const mock = setup()

    await expect(deleteAccount()).rejects.toThrow('NEXT_REDIRECT')

    expect(mock.client.auth.signOut).toHaveBeenCalled()
  })

  it('exige sesión y no llama a la base de datos sin ella', async () => {
    const mock = setup({ user: null })

    const res = await deleteAccount()

    expect(res.error).toBeTruthy()
    expect(mock.rpcCalls).toHaveLength(0)
  })

  it('no cierra la sesión ni redirige si el borrado falla', async () => {
    const mock = setup({ rpc: { eliminar_mi_cuenta: { error: { message: 'boom' } } } })

    const res = await deleteAccount()

    expect(res.error).toBeTruthy()
    expect(mock.client.auth.signOut).not.toHaveBeenCalled()
  })

  it('borra el logo y las imágenes de quien se va, y de nadie más', async () => {
    setup()

    await expect(deleteAccount()).rejects.toThrow('NEXT_REDIRECT')

    expect(almacen.borrados.sort()).toEqual(['logos/user-1/a.png', 'publicaciones/user-1/b.jpg', 'publicaciones/user-1/c.jpg'])
  })

  it('no toca los archivos si la cuenta no se llegó a borrar', async () => {
    setup({ rpc: { eliminar_mi_cuenta: { error: { message: 'boom' } } } })

    await deleteAccount()

    expect(almacen.borrados).toEqual([])
  })

  it('si falla el almacenamiento, la baja termina igual', async () => {
    almacen.falla = true
    const mock = setup()

    await expect(deleteAccount()).rejects.toThrow('NEXT_REDIRECT')

    expect(mock.client.auth.signOut).toHaveBeenCalled()
  })
})
