import { describe, it, expect } from 'vitest'
import { destinoAtras, registrar, type Historial } from '@/lib/historial'

const ir = (h: Historial, ...rutas: string[]) => rutas.reduce((acc, r) => registrar(acc, r, false), h)

describe('historial de navegación', () => {
  it('«atrás» lleva a la pantalla de la que se viene', () => {
    const h = ir({ pila: [] }, '/dashboard/asociacion', '/dashboard/grupos')
    expect(destinoAtras(h)).toBe('/dashboard/asociacion')
  })

  it('con una sola pantalla (abierta directamente) no hay a dónde volver: se usa el destino fijo', () => {
    expect(destinoAtras(ir({ pila: [] }, '/dashboard/grupos'))).toBeNull()
  })

  it('a un formulario ya enviado no se vuelve', () => {
    expect(destinoAtras(ir({ pila: [] }, '/dashboard/grupos/nuevo', '/dashboard/grupos/abc'))).toBeNull()
    expect(destinoAtras(ir({ pila: [] }, '/dashboard/perfil/editar', '/dashboard/perfil'))).toBeNull()
  })

  it('al volver con el botón atrás se quita la pantalla de arriba, no se apila', () => {
    let h = ir({ pila: [] }, '/dashboard/asociacion', '/dashboard/grupos', '/dashboard/grupos/g1')
    h = registrar(h, '/dashboard/grupos', true)
    expect(h.pila).toEqual(['/dashboard/asociacion', '/dashboard/grupos'])
    expect(destinoAtras(h)).toBe('/dashboard/asociacion')
  })

  it('no repite la misma ruta y no crece sin límite', () => {
    expect(ir({ pila: [] }, '/a', '/a').pila).toEqual(['/a'])
    const larga = ir({ pila: [] }, ...Array.from({ length: 80 }, (_, i) => `/p${i}`))
    expect(larga.pila.length).toBe(30)
  })
})
