import { describe, it, expect } from 'vitest'
import { MAX_MENSAJE_EN_CORREO, escapeHtml, recortarMensaje } from '../supabase/functions/_shared/email'

describe('texto del mensaje en el correo', () => {
  it('un mensaje corto sale entero, sin espacios sobrantes', () => {
    expect(recortarMensaje('  Hola, ¿cómo estás?  ')).toBe('Hola, ¿cómo estás?')
  })

  it('uno largo se recorta y lo dice', () => {
    const largo = 'a'.repeat(MAX_MENSAJE_EN_CORREO + 50)
    const r = recortarMensaje(largo)
    expect(r.endsWith('…')).toBe(true)
    expect(r.length).toBe(MAX_MENSAJE_EN_CORREO + 1)
  })

  it('el HTML de un mensaje no se cuela en el correo', () => {
    expect(escapeHtml(recortarMensaje('<script>alert(1)</script> & <b>hola</b>'))).toBe(
      '&lt;script&gt;alert(1)&lt;/script&gt; &amp; &lt;b&gt;hola&lt;/b&gt;',
    )
  })
})
