import { describe, it, expect, vi, beforeEach } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createSupabaseMock, type MockSpec } from './helpers/supabase-mock'
import {
  LIMITE_ARCHIVO,
  repartirGrupos,
  rutaArchivo,
  textoConsentimiento,
  validarGrupo,
  validarMaterial,
  accesoDe,
  validarEncuesta,
  porcentaje,
  type GrupoVisible,
} from '@/lib/grupos'

// ─── lógica pura ──────────────────────────────────────────────────────────

describe('validarMaterial', () => {
  it('acepta un enlace https', () => {
    expect(validarMaterial({ titulo: 'Guía oficial', url: 'https://siette.org/guia' })).toEqual({
      ok: true,
      valor: { titulo: 'Guía oficial', tipo: 'enlace', url: 'https://siette.org/guia' },
    })
  })

  it('rechaza enlaces que no son http(s): un javascript: lo pulsaría otra persona', () => {
    expect(validarMaterial({ titulo: 'Truco', url: 'javascript:alert(1)' }).ok).toBe(false)
    expect(validarMaterial({ titulo: 'Truco', url: 'data:text/html,hola' }).ok).toBe(false)
  })

  it('o enlace o archivo, uno de los dos', () => {
    const archivo = { name: 'a.pdf', type: 'application/pdf', size: 10 }
    expect(validarMaterial({ titulo: 'Doble', url: 'https://a.org', archivo }).ok).toBe(false)
    expect(validarMaterial({ titulo: 'Nada' }).ok).toBe(false)
  })

  it('solo PDF o imágenes, y hasta 4 MB', () => {
    expect(validarMaterial({ titulo: 'Exe', archivo: { name: 'a.exe', type: 'application/x-msdownload', size: 10 } }).ok).toBe(false)
    expect(validarMaterial({ titulo: 'Grande', archivo: { name: 'a.pdf', type: 'application/pdf', size: LIMITE_ARCHIVO + 1 } }).ok).toBe(false)
    expect(validarMaterial({ titulo: 'Bien', archivo: { name: 'a.pdf', type: 'application/pdf', size: 1000 } }).ok).toBe(true)
  })

  it('pide título', () => {
    expect(validarMaterial({ titulo: ' ', url: 'https://a.org' }).ok).toBe(false)
  })
})

describe('rutaArchivo', () => {
  it('queda siempre dentro de la carpeta del grupo, aunque el nombre intente salirse', () => {
    const r = rutaArchivo('g1', '../../otro-grupo/secreto.pdf', 'abc')
    expect(r.startsWith('g1/abc-')).toBe(true)
    expect(r.split('/')).toHaveLength(2)
    expect(r).not.toContain('..')
  })

  it('limpia tildes y espacios', () => {
    expect(rutaArchivo('g1', 'Guía de Trámites.PDF', 'x')).toBe('g1/x-guia-de-tramites.pdf')
  })
})

describe('validarGrupo', () => {
  it('pide tema y un nombre de al menos 3 letras', () => {
    expect(validarGrupo({ hashtagId: '', nombre: 'Duelo' }).ok).toBe(false)
    expect(validarGrupo({ hashtagId: 't1', nombre: 'Du' }).ok).toBe(false)
    expect(validarGrupo({ hashtagId: 't1', nombre: ' Duelo ', descripcion: '', abierto: false })).toEqual({
      ok: true,
      valor: { hashtagId: 't1', nombre: 'Duelo', descripcion: null, abierto: false, solicitud: false, bienvenida: null },
    })
  })

  it('el modo de acceso manda sobre `abierto`, y la solicitud solo existe en un grupo cerrado', () => {
    const r = validarGrupo({ hashtagId: 't1', nombre: 'Duelo', abierto: true, acceso: 'solicitud', bienvenida: ' Hola ' })
    expect(r.ok && r.valor).toMatchObject({ abierto: false, solicitud: true, bienvenida: 'Hola' })
    const a = validarGrupo({ hashtagId: 't1', nombre: 'Duelo', acceso: 'abierto' })
    expect(a.ok && a.valor).toMatchObject({ abierto: true, solicitud: false })
  })

  it('una bienvenida demasiado larga no vale', () => {
    expect(validarGrupo({ hashtagId: 't1', nombre: 'Duelo', bienvenida: 'x'.repeat(501) }).ok).toBe(false)
  })
})

describe('accesoDe', () => {
  it('traduce las dos columnas a un modo', () => {
    expect(accesoDe({ abierto: true, solicitud: true })).toBe('abierto')
    expect(accesoDe({ abierto: false, solicitud: true })).toBe('solicitud')
    expect(accesoDe({ abierto: false, solicitud: false })).toBe('invitacion')
  })
})

describe('validarEncuesta', () => {
  it('limpia las opciones vacías y pide entre 2 y 6', () => {
    expect(validarEncuesta({ pregunta: '¿Qué día?', opciones: ['Lunes', ' ', 'Martes'] })).toEqual({
      ok: true,
      valor: { pregunta: '¿Qué día?', opciones: ['Lunes', 'Martes'] },
    })
    expect(validarEncuesta({ pregunta: '¿Qué día?', opciones: ['Lunes'] }).ok).toBe(false)
    expect(validarEncuesta({ pregunta: '¿Qué día?', opciones: ['a', 'b', 'c', 'd', 'e', 'f', 'g'] }).ok).toBe(false)
  })

  it('no admite opciones repetidas', () => {
    expect(validarEncuesta({ pregunta: '¿Qué día?', opciones: ['Lunes', 'lunes'] }).ok).toBe(false)
  })

  it('porcentaje sin votos es 0, no NaN', () => {
    expect(porcentaje(0, 0)).toBe(0)
    expect(porcentaje(1, 3)).toBe(33)
  })
})

describe('textoConsentimiento', () => {
  it('dice que la asociación y su equipo lo ven todo y que los demás ven tu alias', () => {
    const t = textoConsentimiento('Asociación Siette').join(' ')
    expect(t).toContain('Asociación Siette')
    expect(t).toMatch(/y su equipo moderan este grupo: ven quién está y todo lo que se escribe/)
    expect(t).toMatch(/verán tu alias/)
  })
})

describe('repartirGrupos', () => {
  const g = (id: string, extra: Partial<GrupoVisible>): GrupoVisible => ({
    id,
    nombre: id,
    descripcion: null,
    abierto: true,
    solicitud: false,
    pedida: false,
    hashtag_id: 't-otro',
    tema: 'Otro',
    organizacion: 'Siette',
    miembros: 1,
    soy_miembro: false,
    soy_dueno: false,
    sin_leer: false,
    ultimo_mensaje_en: null,
    ...extra,
  })

  it('los tuyos primero (lo último que se movió arriba), luego los de tus temas, luego el resto', () => {
    const r = repartirGrupos(
      [
        g('otro', {}),
        g('tema', { hashtag_id: 't1' }),
        g('mio-viejo', { soy_miembro: true, ultimo_mensaje_en: '2026-01-01' }),
        g('mio-nuevo', { soy_miembro: true, ultimo_mensaje_en: '2026-02-01' }),
      ],
      new Set(['t1']),
    )
    expect(r.mios.map((x) => x.id)).toEqual(['mio-nuevo', 'mio-viejo'])
    expect(r.deMisTemas.map((x) => x.id)).toEqual(['tema'])
    expect(r.otros.map((x) => x.id)).toEqual(['otro'])
  })
})

// ─── acciones ─────────────────────────────────────────────────────────────

const subidas: string[] = []
const borrados: string[][] = []
const state: { mock: ReturnType<typeof createSupabaseMock> } = { mock: createSupabaseMock() }

vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => state.mock.client,
  getUser: async () => state.mock.user,
}))
vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: () => ({
    storage: {
      from: () => ({
        upload: vi.fn(async (ruta: string) => {
          subidas.push(ruta)
          return { error: null }
        }),
        remove: vi.fn(async (rutas: string[]) => {
          borrados.push(rutas)
          return { error: null }
        }),
      }),
    },
  }),
}))
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))
vi.mock('next/navigation', () => ({
  redirect: (destino: string) => {
    throw new Error(`NEXT_REDIRECT ${destino}`)
  },
}))

const { unirseAGrupo, subirMaterial, enviarAGrupo, reportarMensajeGrupo, revisarMaterial } = await import(
  '@/app/dashboard/grupos/actions'
)

const ANA = { id: 'ana-1', email: 'ana@gmail.com' }

function setup(spec: MockSpec = {}) {
  state.mock = createSupabaseMock({ user: ANA, ...spec })
  return state.mock
}

function formulario(campos: Record<string, string | File>) {
  const f = new FormData()
  for (const [k, v] of Object.entries(campos)) f.set(k, v)
  return f
}

beforeEach(() => {
  vi.clearAllMocks()
  subidas.length = 0
  borrados.length = 0
})

describe('unirseAGrupo', () => {
  it('sin marcar la casilla no entra: ni siquiera llega a la base', async () => {
    const mock = setup()
    const res = await unirseAGrupo('g1', null, false)
    expect(res.error).toBeTruthy()
    expect(mock.rpcCalls).toHaveLength(0)
  })

  it('aceptando, entra con el código de la invitación', async () => {
    const mock = setup()
    expect((await unirseAGrupo('g1', 'cod', true)).success).toBe(true)
    expect(mock.rpcCalls).toEqual([{ name: 'unirse_a_grupo', args: { p_grupo: 'g1', p_codigo: 'cod' } }])
  })

  it('si la base lo rechaza, enseña su motivo', async () => {
    setup({ rpc: { unirse_a_grupo: { error: { message: 'No puedes volver a este grupo' } } } })
    expect((await unirseAGrupo('g1', null, true)).error).toBe('No puedes volver a este grupo')
  })
})

describe('enviarAGrupo', () => {
  it('escribe como una misma, con su sesión', async () => {
    const mock = setup()
    expect((await enviarAGrupo('g1', '  hola  ')).success).toBe(true)
    expect(mock.payloadOf('grupo_mensajes', 'insert')).toEqual({ grupo_id: 'g1', autor_id: 'ana-1', contenido: 'hola' })
  })

  it('un mensaje vacío no llega a la base', async () => {
    const mock = setup()
    expect((await enviarAGrupo('g1', '   ')).error).toBeTruthy()
    expect(mock.didCall('grupo_mensajes', 'insert')).toBe(false)
  })
})

describe('subirMaterial', () => {
  const pdf = () => new File([new Uint8Array(100)], 'Guía.pdf', { type: 'application/pdf' })

  it('si no está en el grupo, no sube nada al almacenamiento', async () => {
    const mock = setup({ rpc: { es_miembro_grupo: { data: false } } })
    const res = await subirMaterial(formulario({ grupoId: 'g1', titulo: 'Guía', archivo: pdf() }))
    expect(res.error).toBeTruthy()
    expect(subidas).toHaveLength(0)
    expect(mock.didCall('grupo_materiales', 'insert')).toBe(false)
  })

  it('dentro del grupo, sube a la carpeta del grupo y guarda la fila con su sesión', async () => {
    const mock = setup({ rpc: { es_miembro_grupo: { data: true } } })
    expect((await subirMaterial(formulario({ grupoId: 'g1', titulo: 'Guía', archivo: pdf() }))).success).toBe(true)
    expect(subidas).toHaveLength(1)
    expect(subidas[0]).toMatch(/^g1\/.+-guia\.pdf$/)
    expect(mock.payloadOf('grupo_materiales', 'insert')).toMatchObject({
      grupo_id: 'g1',
      autor_id: 'ana-1',
      archivo_path: subidas[0],
      url: null,
    })
  })

  it('si la fila falla, el archivo subido se borra', async () => {
    setup({
      rpc: { es_miembro_grupo: { data: true } },
      responses: { 'grupo_materiales.insert': { error: { message: 'violates row-level security' } } },
    })
    expect((await subirMaterial(formulario({ grupoId: 'g1', titulo: 'Guía', archivo: pdf() }))).error).toBeTruthy()
    expect(borrados).toEqual([[subidas[0]]])
  })

  it('un enlace javascript: no se guarda', async () => {
    const mock = setup({ rpc: { es_miembro_grupo: { data: true } } })
    expect((await subirMaterial(formulario({ grupoId: 'g1', titulo: 'Truco', url: 'javascript:alert(1)' }))).error).toBeTruthy()
    expect(mock.didCall('grupo_materiales', 'insert')).toBe(false)
  })
})

describe('revisarMaterial', () => {
  it('al retirar algo con archivo, borra también el archivo', async () => {
    setup({ rpc: { revisar_material_grupo: { data: 'g1/x-guia.pdf' } } })
    expect((await revisarMaterial('g1', 'm1', false)).success).toBe(true)
    expect(borrados).toEqual([['g1/x-guia.pdf']])
  })
})

describe('reportarMensajeGrupo', () => {
  it('solo motivos de la lista, y «Otro» con explicación', async () => {
    const mock = setup()
    expect((await reportarMensajeGrupo(1, 'Me cae mal')).error).toBeTruthy()
    expect((await reportarMensajeGrupo(1, 'Otro', '  ')).error).toBeTruthy()
    expect(mock.rpcCalls).toHaveLength(0)
    expect((await reportarMensajeGrupo(1, 'Acoso o amenazas')).success).toBe(true)
  })
})

// ─── la migración ─────────────────────────────────────────────────────────

describe('migración de grupos', () => {
  const sql = readFileSync(join(process.cwd(), 'supabase/migrations/20261202_grupos.sql'), 'utf8')

  it('todas las tablas con RLS y sin nada para anon', () => {
    for (const t of ['organizaciones', 'grupos', 'grupo_invitaciones', 'grupo_miembros', 'grupo_mensajes', 'grupo_materiales']) {
      expect(sql).toContain(`ALTER TABLE public.${t} ENABLE ROW LEVEL SECURITY`)
    }
    expect(sql).not.toMatch(/GRANT[^;]*TO[^;]*\banon\b/)
  })

  it('el código de invitación no es una columna de grupos (revocar una columna no protege)', () => {
    const grupos = sql.slice(sql.indexOf('CREATE TABLE IF NOT EXISTS public.grupos ('), sql.indexOf('CREATE TABLE IF NOT EXISTS public.grupo_invitaciones'))
    expect(grupos).not.toMatch(/codigo/)
  })

  it('el almacenamiento es privado', () => {
    expect(sql).toMatch(/VALUES \('grupos', 'grupos', false,/)
  })

  it('quitar la marca de organización no borra sus grupos en cascada', () => {
    expect(sql).toMatch(/organizacion_id uuid NOT NULL REFERENCES public\.organizaciones\(profile_id\) ON DELETE RESTRICT/)
  })
})
