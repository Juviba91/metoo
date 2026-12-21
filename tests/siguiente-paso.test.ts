import { describe, it, expect } from 'vitest'
import { siguientePaso, type EntradaSiguientePaso } from '@/lib/siguiente-paso'

const base: EntradaSiguientePaso = {
  alias: 'Ana',
  solicitud: null,
  sinLeer: 0,
  busca: null,
  yaHablo: false,
  buscadorSinHablar: null,
  encuentro: null,
}
const TODO: EntradaSiguientePaso = {
  ...base,
  solicitud: { alias: 'Laura' },
  sinLeer: 2,
  busca: { voluntarios: 3, tema: 'UCI neonatal' },
  buscadorSinHablar: { id: 'u1', alias: 'Marta', tema: 'Duelo' },
  encuentro: { id: 'e1', titulo: 'Café', cuando: 'Lunes · 18:30' },
}

describe('siguientePaso: una sola sugerencia, por orden', () => {
  it('sin nada, no hay tarjeta', () => {
    expect(siguientePaso(base)).toBeNull()
  })

  it('1. una solicitud sin responder gana a todo lo demás', () => {
    const p = siguientePaso(TODO)!
    expect(p.frase).toBe('Laura te ha escrito')
    expect(p.saludo).toBe('Hola, Ana')
    expect(p.href).toBe('#te-han-escrito')
  })

  it('2. mensajes sin leer, en singular y plural', () => {
    const sin = { ...TODO, solicitud: null }
    expect(siguientePaso({ ...sin, sinLeer: 1 })!.frase).toBe('Tienes un mensaje sin leer')
    expect(siguientePaso(sin)!.frase).toBe('Tienes 2 mensajes sin leer')
    expect(siguientePaso(sin)!.href).toBe('/dashboard/chats')
  })

  it('3. quien busca apoyo y aún no ha hablado con nadie ve cuántos voluntarios hay', () => {
    const e = { ...TODO, solicitud: null, sinLeer: 0 }
    const p = siguientePaso(e)!
    expect(p.frase).toBe('¿Quieres hablar con alguien?')
    expect(p.apoyo).toContain('Hay 3 personas que han vivido #UCI neonatal')
    expect(siguientePaso({ ...e, busca: { voluntarios: 1, tema: 'UCI neonatal' } })!.apoyo).toContain('Hay una persona que ha vivido')
  })

  it('3. no insiste si ya hay una conversación', () => {
    const e = { ...TODO, solicitud: null, sinLeer: 0, yaHablo: true }
    expect(siguientePaso(e)!.frase).toBe('Alguien busca apoyo en tu tema')
  })

  it('3. sin voluntarios, tampoco', () => {
    const e = { ...TODO, solicitud: null, sinLeer: 0, busca: { voluntarios: 0, tema: 'UCI neonatal' }, buscadorSinHablar: null }
    expect(siguientePaso(e)!.frase).toBe('Hay un encuentro de tu tema')
  })

  it('4. quien acompaña ve a alguien que busca apoyo y con quien aún no ha hablado', () => {
    const e = { ...TODO, solicitud: null, sinLeer: 0, busca: null }
    const p = siguientePaso(e)!
    expect(p.frase).toBe('Alguien busca apoyo en tu tema')
    expect(p.boton).toBe('Ver a Marta')
    expect(p.href).toBe('/dashboard/perfil/u1')
  })

  it('5. al final, el próximo encuentro', () => {
    const p = siguientePaso({ ...base, encuentro: TODO.encuentro })!
    expect(p.frase).toBe('Hay un encuentro de tu tema')
    expect(p.apoyo).toBe('Café · Lunes · 18:30')
    expect(p.href).toBe('/dashboard/encuentros/e1')
  })
})
