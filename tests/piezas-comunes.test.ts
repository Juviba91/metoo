import { describe, it, expect } from 'vitest'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'

/**
 * Lo que tiene una pieza común no se vuelve a escribir a mano: si alguien lo
 * hace, el error sale sin `role="alert"` o el aviso con otro color, y la app
 * vuelve a tener tres versiones de lo mismo.
 */
const raiz = process.cwd()

function ficheros(dir: string): string[] {
  return readdirSync(dir).flatMap((nombre) => {
    const ruta = join(dir, nombre)
    if (statSync(ruta).isDirectory()) return ficheros(ruta)
    return ruta.endsWith('.tsx') ? [relative(raiz, ruta)] : []
  })
}

const todos = [...ficheros(join(raiz, 'app')), ...ficheros(join(raiz, 'components'))]
const leer = (p: string) => readFileSync(join(raiz, p), 'utf8')

describe('piezas comunes', () => {
  it('los errores van con <MensajeError>, no con un <p> rojo a mano', () => {
    const aMano = todos.filter((p) => /\{error &&[^}]*<(p|span)[^>]*text-destructive/.test(leer(p)))
    expect(aMano).toEqual([])
  })

  it('el aviso ámbar va con <Aviso> o CAJA_AVISO', () => {
    const aMano = todos.filter((p) => p !== 'components/ui/aviso.tsx' && leer(p).includes('border-amber-300/60'))
    expect(aMano).toEqual([])
  })

  it('el bloque de «Antes de entrar» va con <AceptarCondiciones>', () => {
    const aMano = todos.filter((p) => p !== 'components/aceptar-condiciones.tsx' && leer(p).includes('>Antes de entrar<'))
    expect(aMano).toEqual([])
  })
})
