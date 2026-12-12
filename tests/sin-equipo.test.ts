import { describe, it, expect } from 'vitest'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'

/**
 * Las asociaciones lo llevan todo con su cuenta: no hay «equipo» de personas
 * que moderen con su propia cuenta (migración 20261214). Complicaba más de lo
 * que daba, así que estos dos tests impiden que vuelva sin que se decida otra
 * vez: ni en el código ni en la última definición de lo que lo miraba.
 */
const raiz = process.cwd()

function ficheros(dir: string): string[] {
  return readdirSync(dir).flatMap((nombre) => {
    const ruta = join(dir, nombre)
    if (statSync(ruta).isDirectory()) return ficheros(ruta)
    return /\.(ts|tsx)$/.test(ruta) ? [relative(raiz, ruta)] : []
  })
}

const EQUIPO = /organizacion_equipo|organizacion_invitaciones|codigo_equipo|ficha_equipo|unirse_a_equipo|quitar_del_equipo|mostrar_insignia|rpc\('insignias'/

describe('las asociaciones no tienen equipo', () => {
  it('ningún fichero de la app habla con las tablas o funciones del equipo', () => {
    const dir = ['app', 'components', 'lib'].flatMap((d) => ficheros(join(raiz, d)))
    expect(dir.filter((f) => EQUIPO.test(readFileSync(join(raiz, f), 'utf8')))).toEqual([])
  })

  it('la última definición de cada función de la base ya no nombra las tablas del equipo', () => {
    const migraciones = join(raiz, 'supabase', 'migrations')
    const sql = readdirSync(migraciones)
      .filter((f) => f.endsWith('.sql'))
      .sort()
      .map((f) => readFileSync(join(migraciones, f), 'utf8'))
    const ultimas = new Map<string, string>()
    for (const texto of sql) {
      for (const m of texto.matchAll(/CREATE OR REPLACE FUNCTION public\.(\w+)\([\s\S]*?\n\$\$;\n/g)) ultimas.set(m[1], m[0])
    }
    const nombran = [...ultimas].filter(([, def]) => /organizacion_equipo|organizacion_invitaciones/.test(def)).map(([nombre]) => nombre)
    // Las funciones que se borraron con el equipo siguen definidas en migraciones viejas: no cuentan.
    const borradas = ['codigo_equipo', 'ficha_equipo', 'unirse_a_equipo', 'quitar_del_equipo', 'mostrar_insignia', 'insignias']
    expect(nombran.filter((n) => !borradas.includes(n))).toEqual([])
  })
})
