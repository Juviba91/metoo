import { describe, it, expect } from 'vitest'
import { demandaEnTemas, textoPersonas } from '@/lib/demanda'

describe('demanda en los temas de una asociación', () => {
  const filas = [
    { id: 'a', label: 'UCI Neonatal', personas: 5 },
    { id: 'b', label: 'Duelo', personas: 1 },
    { id: 'c', label: 'Otro tema', personas: 9 },
  ]

  it('solo cuenta los temas de la asociación, de más a menos gente', () => {
    expect(demandaEnTemas(filas, ['b', 'a']).map((d) => d.tema)).toEqual(['UCI Neonatal', 'Duelo'])
  })

  it('no da la cifra exacta cuando es muy pequeña: podría señalar a alguien', () => {
    expect(textoPersonas(0)).toBe('Nadie por ahora')
    expect(textoPersonas(1)).toBe('Menos de 3 personas')
    expect(textoPersonas(2)).toBe('Menos de 3 personas')
    expect(textoPersonas(3)).toBe('3 personas')
    expect(textoPersonas(12)).toBe('12 personas')
  })
})
