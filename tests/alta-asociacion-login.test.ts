import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'

const leer = (f: string) => readFileSync(f, 'utf8')

describe('Alta de asociación: el camino por el login', () => {
  it('los accesos llevan a /auth/login?rol=asociacion', () => {
    expect(leer('app/asociaciones/alta/page.tsx')).toContain('/auth/login?rol=asociacion')
    expect(leer('app/onboarding/asociacion/page.tsx')).toContain('/auth/login?rol=asociacion')
    const login = leer('app/auth/login/page.tsx')
    expect(login).not.toContain('href="/asociaciones/alta"')
    expect(login).toContain('/auth/login?rol=asociacion')
  })

  it('el login abre en «Crear cuenta» y, al crearla, sigue al alta de asociación', () => {
    const login = leer('app/auth/login/page.tsx')
    expect(login).toMatch(/\|\| rol \|\| esAsociacion/)
    expect(login).toMatch(/esAsociacion\s*\?\s*'\/onboarding\/asociacion'/)
  })
})
