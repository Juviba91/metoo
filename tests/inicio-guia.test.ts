import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'

const leer = (f: string) => readFileSync(f, 'utf8')

describe('Inicio: la guía de acompañar solo la primera vez', () => {
  const pagina = leer('app/dashboard/page.tsx')

  it('no se enseña si este dispositivo ya la vio', () => {
    expect(pagina).toMatch(/has\('metoo_guia_vista'\)/)
    expect(pagina).toMatch(/!guiaVista/)
  })

  it('ver la tarjeta no cuenta como leer la guía (constancia legal I-6)', () => {
    const ruta = leer('app/api/guia-vista/route.ts')
    expect(ruta).not.toMatch(/guia_voluntario_leida_en['"]?\s*[:=(]/)
    expect(ruta).not.toMatch(/supabase/i)
  })

  it('queda un acceso permanente a la guía en Mi perfil', () => {
    expect(leer('app/dashboard/perfil/page.tsx')).toMatch(/\/dashboard\/acompanar/)
  })

  it('las solicitudes por contestar van aparte de las conversaciones', () => {
    expect(pagina).toMatch(/Te han escrito/)
    expect(pagina).toMatch(/MAX_CONVERSACIONES/)
  })
})
