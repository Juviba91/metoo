import { describe, it, expect } from 'vitest'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

/**
 * La baja conserva la ficha como lápida, así que los `ON DELETE SET NULL` que
 * apuntan a `profiles` no saltan nunca y lo que cuelga de ella sigue ligado a
 * la persona. Cada vez que una migración redefine `eliminar_mi_cuenta` hay que
 * volver a escribir esos UPDATE: ya se perdieron una vez al reescribirla, y
 * este test existe para que no vuelva a pasar en silencio.
 */
const DIR = join(process.cwd(), 'supabase', 'migrations')

function ultimaDefinicion(): string {
  const ficheros = readdirSync(DIR).filter((f) => f.endsWith('.sql')).sort()
  const defs = ficheros
    .map((f) => readFileSync(join(DIR, f), 'utf8'))
    .flatMap((sql) => sql.match(/CREATE OR REPLACE FUNCTION public\.eliminar_mi_cuenta\(\)[\s\S]*?\$\$;/g) ?? [])
  return defs[defs.length - 1] ?? ''
}

describe('eliminar_mi_cuenta (última definición en las migraciones)', () => {
  const def = ultimaDefinicion()

  it('existe', () => {
    expect(def).toContain('eliminar_mi_cuenta')
  })

  it.each([
    ['las aportaciones a las guías', /UPDATE guia_respuestas SET autor_id = NULL/],
    ['quien hizo un reporte', /UPDATE reports SET reporter_id = NULL/],
    ['sobre quién era el reporte', /UPDATE reports SET reported_id = NULL/],
    ['la conversación a la que apuntaba el reporte', /UPDATE reports SET connection_id = NULL/],
    ['el feedback', /UPDATE feedback SET profile_id = NULL/],
    ['las sugerencias de etiquetas', /UPDATE hashtag_suggestions SET profile_id = NULL/],
    ['los avisos de «avísame cuando haya alguien»', /DELETE FROM avisos_tema WHERE profile_id = v_uid/],
    ['las suscripciones a avisos push', /DELETE FROM push_suscripciones WHERE profile_id = v_uid/],
    ['el chat con el equipo', /DELETE FROM mensajes_equipo WHERE usuario_id = v_uid/],
    ['los mensajes en grupos', /DELETE FROM grupo_mensajes WHERE autor_id = v_uid/],
    ['su sitio en los grupos', /DELETE FROM grupo_miembros WHERE profile_id = v_uid/],
    ['el material de grupo pendiente', /DELETE FROM grupo_materiales WHERE autor_id = v_uid AND estado = 'pendiente'/],
    ['el material de grupo publicado', /UPDATE grupo_materiales SET autor_id = NULL WHERE autor_id = v_uid/],
    ['los grupos de una organización', /UPDATE grupos SET archivado_en = now\(\) WHERE organizacion_id = v_uid/],
    ['su sitio en el equipo de una asociación', /DELETE FROM organizacion_equipo WHERE profile_id = v_uid/],
    ['el equipo de su asociación', /DELETE FROM organizacion_equipo WHERE organizacion_id = v_uid/],
    ['el enlace de equipo de su asociación', /DELETE FROM organizacion_invitaciones WHERE organizacion_id = v_uid/],
    ['el correo de contacto de su asociación', /UPDATE organizaciones SET estado = 'baja', email_contacto = NULL/],
    ['sus solicitudes para entrar en grupos', /DELETE FROM grupo_solicitudes WHERE profile_id = v_uid/],
    ['sus votos en encuestas', /DELETE FROM grupo_votos WHERE profile_id = v_uid/],
    ['sus plazas en encuentros', /DELETE FROM encuentro_asistentes WHERE profile_id = v_uid/],
    ['las encuestas que creó', /UPDATE grupo_encuestas SET creada_por = NULL WHERE creada_por = v_uid/],
    ['los encuentros que convocó', /UPDATE encuentros SET creado_por = NULL WHERE creado_por = v_uid/],
    ['los encuentros de su asociación', /UPDATE encuentros SET cancelado_en = now\(\) WHERE organizacion_id = v_uid/],
    ['los recursos de su asociación', /DELETE FROM organizacion_recursos WHERE organizacion_id = v_uid/],
  ])('desvincula %s', (_nombre, patron) => {
    expect(def).toMatch(patron)
  })

  it('sigue conservando la ficha como lápida y borrando el acceso', () => {
    expect(def).toMatch(/deleted_at = now\(\)/)
    expect(def).toMatch(/DELETE FROM auth\.users/)
  })
})
