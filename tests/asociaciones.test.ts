import { describe, it, expect } from 'vitest'
import {
  recursoLegible,
  slugAsociacion,
  validarAlta,
  validarCif,
  validarFicha,
  validarRecursos,
  webLegible,
  type AsociacionPublica,
} from '@/lib/asociaciones'
import { asociacionesDeMisTemas } from '@/lib/derivacion'
import { nombreMes, periodoPorDefecto, totales } from '@/lib/informe'

const TEMA = '00000000-0000-0000-0000-0000000000a1'
const alta = {
  nombre: 'Asociación Siette',
  nombreLegal: 'Asociación Siette por la Promoción de la Persona',
  cif: 'G67170340',
  web: 'siette.org',
  email: 'Info@Siette.org',
  descripcion: '',
  temas: [TEMA],
}

describe('validarCif', () => {
  it('acepta un CIF real, en minúsculas y con espacios', () => {
    expect(validarCif(' g-6717 0340 ')).toEqual({ ok: true, valor: 'G67170340' })
  })

  it('acepta el control en letra cuando toca', () => {
    // 1234567 → control 4 → letra D
    expect(validarCif('Q1234567D').ok).toBe(true)
    expect(validarCif('Q12345674').ok).toBe(true)
  })

  it('rechaza una errata en las cifras', () => {
    const r = validarCif('G67170341')
    expect(r.ok).toBe(false)
  })

  it('rechaza lo que no tiene forma de CIF', () => {
    expect(validarCif('12345678Z').ok).toBe(false)
    expect(validarCif('').ok).toBe(false)
  })
})

describe('slugAsociacion', () => {
  it('quita las palabras de relleno', () => {
    expect(slugAsociacion('Asociación Siette')).toBe('siette')
    expect(slugAsociacion('Fundación de la Esperanza')).toBe('esperanza')
  })

  it('si no queda nada, usa el nombre entero', () => {
    expect(slugAsociacion('Asociación')).toBe('asociacion')
  })

  it('nunca da «alta», que es la página para darse de alta', () => {
    expect(slugAsociacion('Alta')).toBe('alta-asociacion')
  })
})

describe('validarAlta', () => {
  it('normaliza lo que escribe la asociación', () => {
    const r = validarAlta(alta)
    expect(r).toEqual({
      ok: true,
      valor: {
        nombre: 'Asociación Siette',
        nombreLegal: 'Asociación Siette por la Promoción de la Persona',
        cif: 'G67170340',
        slug: 'siette',
        web: 'https://siette.org',
        email: 'info@siette.org',
        descripcion: null,
        temas: [TEMA],
      },
    })
  })

  it('exige temas, y no más de cinco', () => {
    expect(validarAlta({ ...alta, temas: [] }).ok).toBe(false)
    expect(validarAlta({ ...alta, temas: ['a', 'b', 'c', 'd', 'e', 'f'] }).ok).toBe(false)
    // Repetidos cuentan una vez.
    const r = validarAlta({ ...alta, temas: [TEMA, TEMA] })
    expect(r.ok && r.valor.temas).toEqual([TEMA])
  })

  it('rechaza un CIF que no cuadra', () => {
    expect(validarAlta({ ...alta, cif: 'G67170341' }).ok).toBe(false)
  })

  it('rechaza un correo o una web que no lo son', () => {
    expect(validarAlta({ ...alta, email: 'no' }).ok).toBe(false)
    expect(validarAlta({ ...alta, web: 'no es web' }).ok).toBe(false)
  })

  it('no admite un enlace que no sea web', () => {
    expect(validarFicha({ ...alta, web: 'javascript:alert(1)' }).ok).toBe(false)
  })
})

describe('webLegible', () => {
  it('deja solo el dominio', () => {
    expect(webLegible('https://www.siette.org/')).toBe('siette.org')
  })
})


describe('validarRecursos', () => {
  it('acepta webs y teléfonos, y guarda el teléfono como tel:', () => {
    expect(
      validarRecursos([
        { titulo: 'Teléfono de la Esperanza', url: '717 003 717' },
        { titulo: 'Guía', url: 'siette.org/guia' },
        { titulo: '', url: '' },
      ]),
    ).toEqual({
      ok: true,
      valor: [
        { titulo: 'Teléfono de la Esperanza', url: 'tel:717003717' },
        { titulo: 'Guía', url: 'https://siette.org/guia' },
      ],
    })
  })

  it('rechaza lo que no es web ni teléfono, y más de 10', () => {
    expect(validarRecursos([{ titulo: 'Malo', url: 'javascript:alert(1)' }]).ok).toBe(false)
    expect(validarRecursos(Array.from({ length: 11 }, (_, i) => ({ titulo: `R${i}`, url: '112' }))).ok).toBe(false)
  })

  it('se lee bonito', () => {
    expect(recursoLegible('tel:717003717')).toBe('717 003 717')
    expect(recursoLegible('https://www.siette.org/guia')).toBe('siette.org')
  })
})

describe('asociacionesDeMisTemas', () => {
  const a = (nombre: string, temas: string[], grupos = 0): AsociacionPublica => ({
    slug: nombre.toLowerCase(),
    nombre,
    logo_url: null,
    provincia: null,
    modalidad: null,
    seguidores: 0,
    busca_voluntarios: false,
    url_colabora: null,
    respuesta: null,
    fijada: null,
    respuesta_calculada: null,
    nombre_legal: null,
    cif: null,
    web: null,
    email_contacto: null,
    descripcion: null,
    verificada_en: null,
    temas: temas.map((t) => ({ slug: t, label: t })),
    grupos: Array.from({ length: grupos }, (_, i) => ({ id: String(i), nombre: 'g', descripcion: null, tema: 't', miembros: 1 })),
    recursos: [],
    encuentros: [],
  })

  it('solo las de mis temas, las que más coinciden y con más grupos primero', () => {
    const todas = [a('Cero', ['otro']), a('Una', ['duelo'], 1), a('Dos', ['duelo', 'ucin']), a('UnaConMas', ['ucin'], 3)]
    expect(asociacionesDeMisTemas(todas, ['duelo', 'ucin']).map((x) => x.nombre)).toEqual(['Dos', 'UnaConMas', 'Una'])
  })

  it('sin temas no enseña ninguna', () => {
    expect(asociacionesDeMisTemas([a('Una', ['duelo'])], [])).toEqual([])
  })
})

describe('informe', () => {
  it('por defecto, del día 1 de hace 11 meses a hoy', () => {
    expect(periodoPorDefecto(new Date('2026-12-12T10:00:00Z'))).toEqual({ desde: '2026-01-01', hasta: '2026-12-12' })
  })

  it('nombres de mes y totales', () => {
    expect(nombreMes('2026-12')).toBe('dic 2026')
    expect(
      totales([
        { mes: '2026-11', nuevas_personas: 2, mensajes: 10, personas_que_escriben: 2, encuentros: 1, asistentes: 5 },
        { mes: '2026-12', nuevas_personas: 1, mensajes: 4, personas_que_escriben: 1, encuentros: 0, asistentes: 0 },
      ]),
    ).toEqual({ nuevas_personas: 3, mensajes: 14, encuentros: 1, asistentes: 5 })
  })
})

describe('validarAlta: CIF opcional', () => {
  const base = alta

  it('sin CIF, el alta es válida y el CIF queda a null', () => {
    const r = validarAlta({ ...base, cif: '' })
    expect(r.ok).toBe(true)
    if (r.ok) expect(r.valor.cif).toBeNull()
  })

  it('con CIF, se sigue comprobando', () => {
    expect(validarAlta({ ...base, cif: 'G67170341' }).ok).toBe(false)
    const r = validarAlta({ ...base, cif: 'g67170340' })
    expect(r.ok && r.valor.cif).toBe('G67170340')
  })
})
