import { describe, it, expect } from 'vitest'
import { deMadrid, cuandoEs } from '@/lib/fechas'
import { textoPlazas, validarEncuentro } from '@/lib/encuentros'

describe('deMadrid', () => {
  it('pasa la hora de Madrid a UTC, en invierno (+1) y en verano (+2)', () => {
    expect(deMadrid('2026-12-18', '18:30')).toBe('2026-12-18T17:30:00.000Z')
    expect(deMadrid('2027-07-01', '18:30')).toBe('2027-07-01T16:30:00.000Z')
  })

  it('rechaza fechas que no existen o mal escritas', () => {
    expect(deMadrid('2027-02-31', '10:00')).toBeNull()
    expect(deMadrid('18/12/2026', '10:00')).toBeNull()
    expect(deMadrid('2026-12-18', '25:00')).toBeNull()
  })

  it('se lee igual que se escribió', () => {
    expect(cuandoEs(deMadrid('2026-12-18', '18:30'))).toBe('Viernes, 18 de diciembre · 18:30')
  })
})

describe('validarEncuentro', () => {
  const base = {
    organizacionId: 'o1',
    titulo: 'Charla sobre el duelo',
    fecha: '2026-12-18',
    hora: '18:30',
    modalidad: 'presencial',
    lugar: 'C/ Mayor 1, Barcelona',
  }
  const antes = Date.parse('2026-12-01T00:00:00Z')

  it('acepta un encuentro presencial sin límite de plazas', () => {
    const r = validarEncuentro(base, antes)
    expect(r.ok && r.valor).toMatchObject({ empiezaEn: '2026-12-18T17:30:00.000Z', plazas: null, duracion: 60, grupoId: null })
  })

  it('no admite fechas pasadas', () => {
    expect(validarEncuentro(base, Date.parse('2027-01-01T00:00:00Z')).ok).toBe(false)
  })

  it('por videollamada exige un enlace https', () => {
    expect(validarEncuentro({ ...base, modalidad: 'online', lugar: 'Zoom' }, antes).ok).toBe(false)
    expect(validarEncuentro({ ...base, modalidad: 'online', lugar: 'https://meet.example/abc' }, antes).ok).toBe(true)
  })

  it('las plazas, un entero positivo', () => {
    expect(validarEncuentro({ ...base, plazas: '0' }, antes).ok).toBe(false)
    expect(validarEncuentro({ ...base, plazas: '2.5' }, antes).ok).toBe(false)
    const r = validarEncuentro({ ...base, plazas: '12' }, antes)
    expect(r.ok && r.valor.plazas).toBe(12)
  })
})

describe('textoPlazas', () => {
  it('cuenta lo que queda', () => {
    expect(textoPlazas(12, 11)).toBe('Queda 1 plaza')
    expect(textoPlazas(12, 12)).toBe('Completo')
    expect(textoPlazas(null, 3)).toBe('3 personas apuntadas')
  })
})
