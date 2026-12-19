import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

/**
 * El correo de un mensaje privado lleva el texto del mensaje (decisión de
 * producto, recogida en la política de privacidad). Lo que sí se vigila:
 * que el texto se escape y se recorte, que NUNCA vaya en el asunto (sale en las
 * notificaciones y en la pantalla de bloqueo) y que no se guarde en la cola de
 * reintentos, que conserva el cuerpo en la base.
 *
 * La función vive en Deno y aquí no se ejecuta, así que se vigila el código.
 */
const FUNCIONES = join(process.cwd(), 'supabase', 'functions')
const leer = (nombre: string) => readFileSync(join(FUNCIONES, nombre, 'index.ts'), 'utf8')

describe('notify-message', () => {
  const codigo = leer('notify-message')

  it('el texto del mensaje va recortado y escapado', () => {
    expect(codigo).toMatch(/escapeHtml\(recortarMensaje\(/)
  })

  it('el asunto no lleva el texto', () => {
    const asunto = codigo.match(/subject: `([^`]*)`/)?.[1] ?? ''
    expect(asunto).not.toMatch(/content|safeTexto/)
  })

  it('si falla el envío, a la cola va una versión sin el texto', () => {
    expect(codigo).toMatch(/htmlAlReintentar/)
    const reintento = codigo.slice(codigo.indexOf('htmlAlReintentar'))
    expect(reintento).not.toMatch(/safeTexto/)
  })

  it('avisa de que contestar al correo no llega a la otra persona', () => {
    expect(codigo).toMatch(/No contestes a este correo/)
  })

  it('sigue avisando de quién escribe y dónde leerlo', () => {
    expect(codigo).toMatch(/safeAlias/)
    expect(codigo).toMatch(/chatUrl/)
  })
})

describe('pie de los avisos', () => {
  // El pie con el enlace a Ajustes lo pone ahora el marco común
  // (`plantillaCorreo`), no cada función: que no salga dos veces.
  it.each(['notify-message', 'notify-connection'])(
    '%s sale por deliverEmail, que pone el pie con el enlace a Ajustes',
    (nombre) => {
      const codigo = leer(nombre)
      expect(codigo).toMatch(/deliverEmail\(/)
      expect(codigo).not.toMatch(/apoyo de quien ya pasó por lo mismo/)
      expect(codigo).not.toMatch(/desactívalos en tu perfil/)
    },
  )

  it('el marco común enlaza a Ajustes', () => {
    const email = readFileSync(join(process.cwd(), 'supabase/functions/_shared/email.ts'), 'utf8')
    expect(email).toMatch(/\/dashboard\/ajustes/)
  })
})
