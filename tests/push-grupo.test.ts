import { describe, it, expect, vi, beforeEach } from 'vitest'

const envios: { endpoint: string; payload: string }[] = []
let miembros: { profile_id: string }[] = []
let filtros: { metodo: string; args: unknown[] }[] = []

vi.mock('web-push', () => ({
  default: {
    setVapidDetails: vi.fn(),
    sendNotification: vi.fn(async (sub: { endpoint: string }, payload: string) => {
      envios.push({ endpoint: sub.endpoint, payload })
    }),
  },
}))

vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: () => ({
    from: (tabla: string) => {
      const b: Record<string, unknown> = {}
      for (const m of ['eq', 'is', 'neq', 'limit']) {
        b[m] = (...args: unknown[]) => {
          filtros.push({ metodo: m, args })
          return b
        }
      }
      b.select = () => b
      b.maybeSingle = async () => ({ data: tabla === 'grupos' ? { nombre: 'Familias UCI' } : { alias: 'Bea' } })
      // Cada miembro tiene un dispositivo, y su endpoint dice de quién es.
      b.then = (ok: (v: unknown) => unknown) =>
        Promise.resolve(
          tabla === 'grupo_miembros' ? { data: miembros } : { data: [{ id: 's', endpoint: `https://push.example/${filtros.length}`, p256dh: 'k', auth: 'a' }] },
        ).then(ok)
      return b
    },
  }),
}))

beforeEach(() => {
  envios.length = 0
  filtros = []
  miembros = [{ profile_id: 'u-ana' }, { profile_id: 'u-carl' }]
  process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY = 'pub'
  process.env.VAPID_PRIVATE_KEY = 'priv'
  vi.resetModules()
})

describe('push de grupos y aceptaciones', () => {
  it('avisa a los demás miembros con el nombre del grupo, nunca con el texto ni el autor', async () => {
    const { avisarGrupo } = await import('@/lib/push')

    await avisarGrupo('g1', 'u-bea')

    expect(envios).toHaveLength(2)
    const aviso = JSON.parse(envios[0].payload)
    expect(aviso).toEqual({
      titulo: 'Mensaje nuevo en tu grupo',
      cuerpo: 'Hay mensajes nuevos en «Familias UCI»',
      url: '/dashboard/grupos/g1',
      etiqueta: 'grupo-g1',
    })
    expect(aviso.cuerpo).not.toMatch(/Bea/)
  })

  it('no avisa a quien escribe, ni a quien lo echaron, y acota los destinatarios', async () => {
    const { avisarGrupo } = await import('@/lib/push')

    await avisarGrupo('g1', 'u-bea')

    expect(filtros).toContainEqual({ metodo: 'neq', args: ['profile_id', 'u-bea'] })
    expect(filtros).toContainEqual({ metodo: 'is', args: ['expulsado_en', null] })
    expect(filtros.some((f) => f.metodo === 'limit')).toBe(true)
  })

  it('un grupo sin más miembros no manda nada', async () => {
    miembros = []
    const { avisarGrupo } = await import('@/lib/push')

    await avisarGrupo('g1', 'u-bea')

    expect(envios).toEqual([])
  })

  it('avisa a quien abrió la conversación de que la han aceptado', async () => {
    const { avisarAceptacion } = await import('@/lib/push')

    await avisarAceptacion('c1', 'u-bea', 'u-ana')

    expect(JSON.parse(envios[0].payload)).toEqual({
      titulo: 'Han aceptado tu solicitud',
      cuerpo: 'Bea ha aceptado hablar contigo',
      url: '/dashboard/chat/c1',
      etiqueta: 'chat-c1',
    })
  })
})
