import { describe, it, expect } from 'vitest'
import { calcularActividad } from '@/lib/actividad'

const ahora = new Date('2026-12-22T12:00:00Z')
const hace = (dias: number) => new Date(ahora.getTime() - dias * 86_400_000).toISOString()

describe('actividad reciente', () => {
  const usuarios = [
    { id: 'a', email: 'a@gmail.com', created_at: hace(2), last_sign_in_at: hace(1) },
    { id: 'b', email: 'b@gmail.com', created_at: hace(40), last_sign_in_at: hace(10) },
    { id: 'c', email: 'c@gmail.com', created_at: hace(60), last_sign_in_at: hace(50) },
    { id: 'v', email: 'v@gmail.com', created_at: hace(30), last_sign_in_at: hace(3) },
    { id: 't', email: 't@test.local', created_at: hace(1), last_sign_in_at: hace(0) },
  ]
  const perfiles = [
    { id: 'a', role: 'seeker', is_active: true, deleted_at: null },
    { id: 'b', role: 'volunteer', is_active: true, deleted_at: null },
    { id: 'c', role: 'volunteer', is_active: false, deleted_at: null },
    { id: 'v', role: 'volunteer', is_active: true, deleted_at: null },
    { id: 't', role: 'volunteer', is_active: true, deleted_at: null },
  ]
  const l = (r: ReturnType<typeof calcularActividad>, etiqueta: string) => r.find((x) => x.etiqueta === etiqueta)!

  it('cuenta quién ha entrado hace poco, sin cuentas de prueba', () => {
    const r = calcularActividad({ usuarios, perfiles, conexiones: [], suscripciones: [], ahora })
    expect(l(r, 'Han entrado en los últimos 7 días')).toMatchObject({ personas: 2, de: 4 })
    expect(l(r, 'Han entrado en los últimos 30 días')).toMatchObject({ personas: 3, de: 4 })
    expect(l(r, 'Se registraron en los últimos 7 días')).toMatchObject({ personas: 1 })
  })

  it('el lado de quien acompaña: disponibles, a quién le han pedido y quién ha aceptado', () => {
    const conexiones = [
      { seeker_id: 'a', volunteer_id: 'b', status: 'accepted' },
      { seeker_id: 'a', volunteer_id: 'v', status: 'pending' },
      // Abrió el voluntario: la recibe quien busca, no cuenta como solicitud a un voluntario.
      { seeker_id: 'a', volunteer_id: 'v', status: 'pending', abre_voluntario: true },
    ]
    const r = calcularActividad({ usuarios, perfiles, conexiones, suscripciones: [], ahora })
    expect(l(r, 'Voluntarios disponibles').personas).toBe(2)
    expect(l(r, '… a los que alguien ha pedido hablar')).toMatchObject({ personas: 2, de: 2 })
    expect(l(r, '… que han aceptado alguna conversación')).toMatchObject({ personas: 1, de: 2 })
  })

  it('avisos en el móvil: personas, no suscripciones (una persona puede tener varios móviles)', () => {
    const suscripciones = [{ profile_id: 'a' }, { profile_id: 'a' }, { profile_id: 't' }]
    const r = calcularActividad({ usuarios, perfiles, conexiones: [], suscripciones, ahora })
    expect(l(r, 'Con avisos en el móvil activados')).toMatchObject({ personas: 1, de: 4 })
  })
})
