import { describe, it, expect } from 'vitest'
import { slugAsociacion, validarAlta, validarCif, validarFicha, webLegible } from '@/lib/asociaciones'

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
