import { describe, it, expect } from 'vitest'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

/**
 * `asociaciones_publicas` se lee sin sesión y con ella. Si llama a una función
 * y esa función no se puede ejecutar con `anon` y `authenticated`, la vista
 * ENTERA falla y las asociaciones desaparecen de la portada, el directorio e
 * Inicio, sin ningún error a la vista (la consulta devuelve vacío). Pasó con
 * `respuesta_calculada` (migración 20261222, quitó el permiso a todos). En
 * local no se vio porque se probaba como postgres.
 */
const DIR = join(process.cwd(), 'supabase', 'migrations')
const ficheros = readdirSync(DIR).filter((f) => f.endsWith('.sql')).sort()
const sql = ficheros.map((f) => ({ f, texto: readFileSync(join(DIR, f), 'utf8').replace(/--[^\n]*/g, '') }))

/** El texto de la última definición de la vista, en orden de migraciones. */
function ultimaVista(): string {
  let vista = ''
  for (const { texto } of sql) {
    const m = texto.match(/CREATE OR REPLACE VIEW public\.asociaciones_publicas AS[\s\S]*?;\s*(?:\n|$)/i)
    if (m) vista = m[0]
  }
  return vista
}

/** Funciones propias (creadas en las migraciones) a las que llama el texto. */
function funcionesLlamadas(texto: string): string[] {
  const propias = new Set<string>()
  for (const { texto: t } of sql) for (const m of t.matchAll(/CREATE (?:OR REPLACE )?FUNCTION public\.(\w+)\s*\(/gi)) propias.add(m[1].toLowerCase())
  return [...new Set([...texto.matchAll(/\b([a-z_][a-z0-9_]*)\s*\(/gi)].map((m) => m[1].toLowerCase()))].filter((n) => propias.has(n))
}

/** ¿Puede ejecutarla este rol al final de todas las migraciones? (por defecto, PUBLIC sí.) */
function puedeEjecutar(funcion: string, rol: 'anon' | 'authenticated'): boolean {
  let permitido = true
  const re = new RegExp(`(REVOKE|GRANT)\\s+(?:ALL|EXECUTE)[^;]*?ON FUNCTION\\s+public\\.${funcion}\\s*\\([^)]*\\)\\s+(FROM|TO)\\s+([^;]+);`, 'gi')
  for (const { texto } of sql) {
    for (const m of texto.matchAll(re)) {
      const roles = m[3].split(',').map((r) => r.trim().toLowerCase())
      const afecta = roles.includes(rol) || roles.includes('public')
      if (!afecta) continue
      permitido = m[1].toUpperCase() === 'GRANT'
    }
  }
  return permitido
}

describe('la vista pública de asociaciones', () => {
  const vista = ultimaVista()
  const funciones = funcionesLlamadas(vista)

  it('se encuentra la definición y llama a alguna función propia', () => {
    expect(vista).toContain('asociaciones_publicas')
    expect(funciones).toContain('respuesta_calculada')
  })

  for (const rol of ['anon', 'authenticated'] as const) {
    it(`todas las funciones que usa se pueden ejecutar como ${rol}`, () => {
      const sinPermiso = funciones.filter((f) => !puedeEjecutar(f, rol))
      expect(sinPermiso).toEqual([])
    })
  }

  it('el detector detecta: con la migración como estaba (REVOKE a todos), falla', () => {
    const roto = 'REVOKE ALL ON FUNCTION public.respuesta_calculada(uuid) FROM PUBLIC, anon, authenticated;'
    const re = /(REVOKE|GRANT)\s+(?:ALL|EXECUTE)[^;]*?ON FUNCTION\s+public\.respuesta_calculada\s*\([^)]*\)\s+(FROM|TO)\s+([^;]+);/i
    const m = roto.match(re)!
    expect(m[1]).toBe('REVOKE')
    expect(m[3].toLowerCase()).toContain('anon')
  })
})
