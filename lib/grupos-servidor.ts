import { createClient } from '@/lib/supabase/server'

/**
 * Lo que necesitan las tres pantallas de un grupo cuando ya estás dentro. Si no
 * estás (o te sacaron), la política no deja leer la fila del grupo cerrado ni
 * los miembros, y `dentro` es false.
 */
export async function cargarGrupo(grupoId: string, userId: string) {
  const supabase = await createClient()
  const [{ data: dentro }, { data: grupo }, { count: miembros }] = await Promise.all([
    supabase.rpc('es_miembro_grupo', { p_grupo: grupoId }),
    supabase
      .from('grupos')
      .select('id, nombre, descripcion, abierto, solicitud, aviso, aviso_en, bienvenida, organizacion_id, organizaciones(nombre, organizacion_equipo(profile_id)), hashtags(label)')
      .eq('id', grupoId)
      .maybeSingle(),
    supabase.from('grupo_miembros').select('profile_id', { count: 'exact', head: true }).eq('grupo_id', grupoId).is('expulsado_en', null),
  ])

  if (!grupo) return { dentro: false as const, grupo: null }

  const org = grupo.organizaciones as unknown as { nombre: string; organizacion_equipo: { profile_id: string }[] | null } | null
  const organizacion = org?.nombre ?? 'La asociación'
  // Quién lleva el grupo además de la cuenta de la asociación (sale con su
  // insignia). Solo lo ve quien está dentro: fuera, la política lo deja vacío.
  const equipo = (org?.organizacion_equipo ?? []).map((e) => e.profile_id)
  const tema = (grupo.hashtags as unknown as { label: string } | null)?.label ?? ''
  const soyDueno = grupo.organizacion_id === userId || equipo.includes(userId)
  const n = miembros ?? 0
  return {
    dentro: Boolean(dentro),
    grupo: {
      id: grupo.id,
      nombre: grupo.nombre,
      descripcion: grupo.descripcion,
      abierto: grupo.abierto,
      solicitud: grupo.solicitud,
      aviso: grupo.aviso,
      avisoEn: grupo.aviso_en,
      bienvenida: grupo.bienvenida,
      organizacionId: grupo.organizacion_id,
      organizacion,
      equipo,
      tema,
      soyDueno,
      detalle: `#${tema} · ${organizacion} · ${n} ${n === 1 ? 'persona' : 'personas'}`,
    },
  }
}
