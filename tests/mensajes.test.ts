import { describe, it, expect } from 'vitest'
import { fusionarMensajes, ultimoAjeno, validarMensaje, LIMITE_MENSAJE, type MensajeChat } from '@/lib/mensajes'
import { claveDia, diaLargo, fecha, fechaSinAno, hora } from '@/lib/fechas'

const m = (id: string, autorId: string, contenido: string, creadoEn: string, extra: Partial<MensajeChat> = {}): MensajeChat => ({
  id,
  autorId,
  contenido,
  creadoEn,
  ...extra,
})

describe('validarMensaje', () => {
  it('recorta, y rechaza vacío o demasiado largo', () => {
    expect(validarMensaje('  hola  ')).toEqual({ ok: true, valor: 'hola' })
    expect(validarMensaje('   ').ok).toBe(false)
    for (const v of ['', '   \n', null, undefined, 5]) expect(validarMensaje(v).ok).toBe(false)
    expect(validarMensaje('a'.repeat(LIMITE_MENSAJE)).ok).toBe(true)
    expect(validarMensaje('a'.repeat(LIMITE_MENSAJE + 1)).ok).toBe(false)
  })
})

describe('fusionarMensajes', () => {
  const base = [m('1', 'ana', 'hola', '2026-12-02T10:00:00Z'), m('2', 'bea', 'qué tal', '2026-12-02T10:01:00Z')]

  it('añade lo llegado en vivo que el servidor aún no ha devuelto, en orden', () => {
    const r = fusionarMensajes(base, [m('3', 'ana', 'bien', '2026-12-02T10:02:00Z')])
    expect(r.map((x) => x.id)).toEqual(['1', '2', '3'])
  })

  it('no repite lo que ya está en el servidor', () => {
    expect(fusionarMensajes(base, [base[1]])).toHaveLength(2)
  })

  it('lo llegado en vivo sustituye a lo del servidor con el mismo id (p. ej. se acaba de ocultar)', () => {
    const r = fusionarMensajes(base, [{ ...base[1], oculto: true }])
    expect(r[1].oculto).toBe(true)
  })

  it('lo que estás enviando sale hasta que llega el real, y entonces una sola vez', () => {
    const pendiente = m('tmp-1', 'ana', 'bien', '2026-12-02T10:02:00Z', { enviando: true })
    expect(fusionarMensajes(base, [pendiente]).map((x) => x.id)).toEqual(['1', '2', 'tmp-1'])
    const real = m('3', 'ana', 'bien', '2026-12-02T10:02:01Z')
    expect(fusionarMensajes([...base, real], [pendiente]).map((x) => x.id)).toEqual(['1', '2', '3'])
  })

  it('un mensaje real antiguo con el mismo texto no se come el que estás enviando ahora', () => {
    const viejo = m('0', 'ana', 'ok', '2026-12-01T10:00:00Z')
    const pendiente = m('tmp-1', 'ana', 'ok', '2026-12-02T10:05:00Z', { enviando: true })
    expect(fusionarMensajes([viejo], [pendiente]).map((x) => x.id)).toEqual(['0', 'tmp-1'])
  })

  it('dos envíos iguales seguidos: cada real casa con uno', () => {
    const p1 = m('tmp-1', 'ana', 'ok', '2026-12-02T10:05:00Z', { enviando: true })
    const p2 = m('tmp-2', 'ana', 'ok', '2026-12-02T10:05:02Z', { enviando: true })
    const r1 = m('9', 'ana', 'ok', '2026-12-02T10:05:01Z')
    expect(fusionarMensajes([r1], [p1, p2]).map((x) => x.id)).toEqual(['9', 'tmp-2'])
  })
})

describe('ultimoAjeno', () => {
  it('el último de otra persona, sin contar lo que se está enviando', () => {
    const lista = [m('1', 'bea', 'a', '1'), m('2', 'ana', 'b', '2'), m('tmp', 'bea', 'c', '3', { enviando: true })]
    expect(ultimoAjeno(lista, 'ana')).toBe('1')
  })
})

describe('fechas, siempre en hora de Madrid', () => {
  it('la hora y el día no dependen de la zona del servidor', () => {
    // 23:30 UTC del 1 de diciembre son las 00:30 del 2 en Madrid.
    expect(hora('2026-12-01T23:30:00Z')).toBe('00:30')
    expect(claveDia('2026-12-01T23:30:00Z')).toBe('2026-12-02')
    expect(diaLargo('2026-12-01T23:30:00Z')).toBe('Miércoles, 2 de diciembre')
    expect(fecha('2026-12-02T10:00:00Z')).toBe('2 dic 2026')
  })

  it('una fecha vacía o rota no rompe la pantalla', () => {
    // Pasó en el admin: el último acceso de una cuenta que nunca entró.
    for (const f of [hora, diaLargo, fecha, fechaSinAno, claveDia]) {
      expect(f(null)).toBe('—')
      expect(f('no es una fecha')).toBe('—')
    }
  })
})
