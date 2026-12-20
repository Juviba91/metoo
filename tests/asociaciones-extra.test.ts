import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createSupabaseMock } from './helpers/supabase-mock'
import type { AsociacionPublica } from '@/lib/asociaciones'
import { slugAsociacion, validarRespuestasGuardadas, validarUrlColabora } from '@/lib/asociaciones'
import { asociacionesPorTema, asociacionesQueBuscanVoluntarios, proximosEncuentrosDeTemas } from '@/lib/derivacion'
import { filtrar, resolverFiltro, rutaSeo, rutasSeo, tituloSeo } from '@/lib/asociaciones-seo'
import { trocearEnlaces } from '@/lib/enlaces'
import { provinciaDeSlug, slugProvincia } from '@/lib/provincias'

const state: { mock: ReturnType<typeof createSupabaseMock> } = { mock: createSupabaseMock() }
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => state.mock.client,
  getUser: async () => state.mock.user,
}))

function asoc(slug: string, extra: Partial<AsociacionPublica> = {}): AsociacionPublica {
  return {
    slug,
    nombre: slug.toUpperCase(),
    nombre_legal: null,
    cif: null,
    web: null,
    email_contacto: null,
    descripcion: null,
    verificada_en: null,
    temas: [],
    grupos: [],
    recursos: [],
    encuentros: [],
    logo_url: null,
    provincia: null,
    modalidad: null,
    seguidores: 0,
    busca_voluntarios: false,
    url_colabora: null,
    respuesta: null,
    fijada: null,
    respuesta_calculada: null,
    ...extra,
  }
}

const UCI = { slug: 'uci-neonatal', label: 'UCI neonatal' }
const DUELO = { slug: 'duelo', label: 'Duelo' }

describe('validaciones de la ficha', () => {
  it('el enlace para colaborar se guarda siempre en https', () => {
    expect(validarUrlColabora('http://siette.org/socios')).toEqual({ ok: true, valor: 'https://siette.org/socios' })
    expect(validarUrlColabora('siette.org/dona')).toEqual({ ok: true, valor: 'https://siette.org/dona' })
    expect(validarUrlColabora('')).toEqual({ ok: true, valor: null })
    expect(validarUrlColabora('no es una web').ok).toBe(false)
  })

  it('respuestas guardadas: hasta 3, de hasta 500 letras, sin vacías', () => {
    expect(validarRespuestasGuardadas([' hola ', '', '  ', 'adiós'])).toEqual({ ok: true, valor: ['hola', 'adiós'] })
    expect(validarRespuestasGuardadas(['a', 'b', 'c', 'd']).ok).toBe(false)
    expect(validarRespuestasGuardadas(['x'.repeat(501)]).ok).toBe(false)
  })

  it('ninguna ficha puede llamarse como las páginas por tema o provincia', () => {
    expect(slugAsociacion('Tema')).not.toBe('tema')
    expect(slugAsociacion('Provincia')).not.toBe('provincia')
  })
})

describe('derivación en Inicio', () => {
  it('buscan voluntarios: solo las de mis temas que lo han marcado', () => {
    const todas = [
      asoc('a', { temas: [UCI], busca_voluntarios: true }),
      asoc('b', { temas: [UCI] }),
      asoc('c', { temas: [DUELO], busca_voluntarios: true }),
    ]
    expect(asociacionesQueBuscanVoluntarios(todas, ['uci-neonatal']).map((a) => a.slug)).toEqual(['a'])
    expect(asociacionesQueBuscanVoluntarios(todas, [])).toEqual([])
  })

  it('próximos encuentros: de mis temas, futuros y el más cercano primero', () => {
    const e = (id: string, empieza_en: string) => ({ id, titulo: id, empieza_en, modalidad: 'online' as const, plazas: null, apuntados: 0 })
    const todas = [
      asoc('a', { temas: [UCI], encuentros: [e('tarde', '2027-01-10T18:00:00Z'), e('pasado', '2026-01-01T10:00:00Z')] }),
      asoc('b', { temas: [UCI], encuentros: [e('pronto', '2027-01-05T18:00:00Z')] }),
      asoc('c', { temas: [DUELO], encuentros: [e('otro-tema', '2027-01-02T18:00:00Z')] }),
    ]
    const r = proximosEncuentrosDeTemas(todas, ['uci-neonatal'], new Date('2026-12-20T00:00:00Z'))
    expect(r.map((x) => x.id)).toEqual(['pronto', 'tarde'])
    expect(r[0].asociacion).toEqual({ slug: 'b', nombre: 'B' })
  })

  it('cuenta asociaciones por tema', () => {
    expect(asociacionesPorTema([{ temas: [UCI, DUELO] }, { temas: [UCI] }])).toEqual({ 'uci-neonatal': 2, duelo: 1 })
  })
})

describe('páginas por tema y provincia', () => {
  const todas = [
    asoc('a', { temas: [UCI], provincia: 'Barcelona' }),
    asoc('b', { temas: [UCI, DUELO], provincia: 'A Coruña' }),
    asoc('c', { temas: [DUELO] }),
  ]

  it('provincia ↔ slug sin tildes ni espacios', () => {
    expect(slugProvincia('A Coruña')).toBe('a-coruna')
    expect(provinciaDeSlug('a-coruna')).toBe('A Coruña')
    expect(provinciaDeSlug('narnia')).toBeNull()
  })

  it('filtra y titula', () => {
    const f = resolverFiltro(todas, 'uci-neonatal', 'barcelona')!
    expect(tituloSeo(f)).toBe('Asociaciones de UCI neonatal en Barcelona')
    expect(filtrar(todas, f).map((a) => a.slug)).toEqual(['a'])
  })

  it('un tema o provincia que no existe no da página', () => {
    expect(resolverFiltro(todas, 'nada')).toBeNull()
    expect(resolverFiltro(todas, undefined, 'narnia')).toBeNull()
  })

  it('el sitemap solo lleva combinaciones con alguna asociación', () => {
    expect(rutasSeo(todas)).toEqual([
      '/asociaciones/provincia/a-coruna',
      '/asociaciones/provincia/barcelona',
      '/asociaciones/tema/duelo',
      '/asociaciones/tema/duelo/a-coruna',
      '/asociaciones/tema/uci-neonatal',
      '/asociaciones/tema/uci-neonatal/a-coruna',
      '/asociaciones/tema/uci-neonatal/barcelona',
    ])
    expect(rutaSeo({})).toBe('/asociaciones')
  })
})

describe('enlaces en publicaciones de asociaciones', () => {
  it('separa los enlaces y deja fuera la puntuación del final', () => {
    expect(trocearEnlaces('Inscríbete en https://siette.org/taller. ¡Te esperamos!')).toEqual([
      { texto: 'Inscríbete en ' },
      { texto: 'https://siette.org/taller', href: 'https://siette.org/taller' },
      { texto: '. ¡Te esperamos!' },
    ])
    expect(trocearEnlaces('Mira www.siette.org')).toEqual([
      { texto: 'Mira ' },
      { texto: 'www.siette.org', href: 'https://www.siette.org' },
    ])
    expect(trocearEnlaces('sin enlaces')).toEqual([{ texto: 'sin enlaces' }])
  })

  it('no convierte javascript: ni otros esquemas', () => {
    expect(trocearEnlaces('javascript:alert(1)').some((t) => t.href)).toBe(false)
  })
})

describe('/asociaciones/[slug]/ir: cuenta el clic y lleva a su web', () => {
  beforeEach(() => vi.clearAllMocks())

  async function ir(query: string, ficha: unknown) {
    state.mock = createSupabaseMock({ user: null, responses: { 'asociaciones_publicas.select': { data: ficha } } })
    const { GET } = await import('@/app/asociaciones/[slug]/ir/route')
    const { NextRequest } = await import('next/server')
    return GET(new NextRequest(`https://www.metoonetwork.xyz/asociaciones/siette/ir${query}`), {
      params: Promise.resolve({ slug: 'siette' }),
    })
  }

  it('el destino sale de la ficha, nunca de la URL', async () => {
    const res = await ir('?a=web&url=https://malo.example', { web: 'https://siette.org', url_colabora: null })
    expect(res.headers.get('location')).toBe('https://siette.org/')
    expect(state.mock.rpcCalls).toEqual([{ name: 'contar_visita_asociacion', args: { p_slug: 'siette', p_tipo: 'web' } }])
  })

  it('«Colabora» va a su enlace de colaborar', async () => {
    const res = await ir('?a=colabora', { web: 'https://siette.org', url_colabora: 'https://siette.org/socios' })
    expect(res.headers.get('location')).toBe('https://siette.org/socios')
  })

  it('sin enlace, vuelve a la ficha y no cuenta nada', async () => {
    const res = await ir('?a=colabora', { web: 'https://siette.org', url_colabora: null })
    expect(res.headers.get('location')).toBe('https://www.metoonetwork.xyz/asociaciones/siette')
    expect(state.mock.rpcCalls).toEqual([])
  })
})

describe('tercera tanda', async () => {
  const { textoRespuesta } = await import('@/lib/asociaciones')
  const { pasosFicha } = await import('@/lib/ficha-completa')
  const { encuentrosDeProvincia, encuentrosPublicos, provinciasConEncuentros } = await import('@/lib/encuentros-publicos')

  it('tiempo de respuesta: manda lo calculado, y si es lento no se dice nada', () => {
    expect(textoRespuesta({ respuesta: 'mismo_dia', respuesta_calculada: null })).toBe('Suele responder en el día')
    expect(textoRespuesta({ respuesta: 'mismo_dia', respuesta_calculada: 'dias' })).toBe('Suele responder en 1–2 días')
    expect(textoRespuesta({ respuesta: 'mismo_dia', respuesta_calculada: 'lento' })).toBeNull()
    expect(textoRespuesta({ respuesta: null, respuesta_calculada: null })).toBeNull()
  })

  it('completa tu ficha: marca lo hecho y lleva a hacer lo que falta', () => {
    const pasos = pasosFicha({ logo: true, descripcion: true, provincia: false, colabora: false, publicaciones: 0, grupos: 2, encuentros: 0 })
    expect(pasos.filter((p) => p.hecho).map((p) => p.clave)).toEqual(['logo', 'descripcion', 'grupo'])
    expect(pasos.find((p) => p.clave === 'publicacion')!.href).toBe('/feed')
  })

  it('encuentros por provincia: los de allí y aparte los online de otras; sin ninguno, no hay página', () => {
    const e = (id: string, modalidad: 'presencial' | 'online') => ({ id, titulo: id, empieza_en: '2027-01-10T18:00:00Z', modalidad, plazas: null, apuntados: 0 })
    const todas = [
      asoc('bcn', { provincia: 'Barcelona', encuentros: [e('cafe', 'presencial')] }),
      asoc('mad', { provincia: 'Madrid', encuentros: [e('video', 'online'), e('charla', 'presencial')] }),
      asoc('sev', { provincia: 'Sevilla' }),
    ]
    const todos = encuentrosPublicos(todas, new Date('2026-12-20T00:00:00Z'))
    const r = encuentrosDeProvincia(todos, 'barcelona')!
    expect(r.aqui.map((x) => x.id)).toEqual(['cafe'])
    expect(r.online.map((x) => x.id)).toEqual(['video'])
    expect(encuentrosDeProvincia(todos, 'sevilla')).toBeNull()
    expect(provinciasConEncuentros(todos).map((p) => p.ruta)).toEqual(['/encuentros/barcelona', '/encuentros/madrid'])
  })
})
