import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'

const leer = (f: string) => readFileSync(f, 'utf8')

describe('Quien recibe la solicitud es quien la responde', () => {
  const acciones = leer('app/dashboard/actions.ts')

  it('aceptar y rechazar comprueban al destinatario, no «ser el voluntario»', () => {
    // Solo en aceptar y rechazar (el tope diario de quien abre sí mira volunteer_id).
    const respuestas = acciones.slice(acciones.indexOf('export async function acceptConnection'), acciones.indexOf('export async function requestConnection'))
    expect(respuestas).not.toMatch(/\.eq\('volunteer_id', user\.id\)/)
    expect(acciones.match(/destinatarioDe\(conn\) !== user\.id/g)?.length).toBe(2)
  })

  it('responder a un mensaje acepta si eres el destinatario', () => {
    expect(acciones).toMatch(/conn\.status === 'pending' && destinatarioDe\(conn\) === user\.id/)
  })

  it('la migración limita aceptar/rechazar y crear a cada parte', () => {
    const sql = leer('supabase/migrations/20261216_voluntario_escribe_primero.sql')
    expect(sql).toMatch(/ADD COLUMN IF NOT EXISTS abre_voluntario boolean NOT NULL DEFAULT false/)
    expect(sql).toMatch(/ALTER POLICY conn_update[\s\S]*CASE WHEN abre_voluntario THEN seeker_id ELSE volunteer_id END/)
    expect(sql).toMatch(/CREATE POLICY conn_insert[\s\S]*abre_voluntario/)
  })
})

describe('avisos push', () => {
  it('aceptar avisa a quien abrió, y escribir en un grupo avisa a los demás', () => {
    expect(leer('app/dashboard/actions.ts')).toMatch(/avisarAceptacion\(connectionId, user\.id, abrio\)/)
    expect(leer('app/dashboard/grupos/actions.ts')).toMatch(/avisarGrupo\(grupoId, user\.id\)/)
  })
})
