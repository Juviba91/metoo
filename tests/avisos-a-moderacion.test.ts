import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'

const sql = readFileSync('supabase/migrations/20261217_avisos_a_moderacion.sql', 'utf8')

describe('avisos a moderación', () => {
  it('un aviso nunca rompe lo que lo provoca', () => {
    expect(sql).toMatch(/EXCEPTION WHEN OTHERS THEN\s+RAISE WARNING/)
  })

  it('las cuentas de prueba y las de asociación no avisan como persona nueva', () => {
    expect(sql).toMatch(/LIKE '%@test\.local'/)
    expect(sql).toMatch(/FROM organizaciones WHERE profile_id = NEW\.id/)
    // Deferido: la asociación inserta primero el perfil y luego su fila.
    expect(sql).toMatch(/CREATE CONSTRAINT TRIGGER profiles_avisar_nuevo[\s\S]*INITIALLY DEFERRED/)
  })

  it('no lleva el correo de nadie ni lo que haya escrito', () => {
    expect(sql).not.toMatch(/NEW\.email|u\.email,|NEW\.bio|NEW\.content/)
  })
})
