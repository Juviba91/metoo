'use server'

import { randomUUID } from 'node:crypto'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { createClient, getUser } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { LIMITE_AVISO, rutaArchivo, validarEncuesta, validarGrupo, validarMaterial, type Acceso } from '@/lib/grupos'
import { hayRiesgo } from '@/lib/riesgo'
import { validarMensaje } from '@/lib/mensajes'
import { validarReporte } from '@/lib/reportes'
import { mensajeDe, type ResultadoAccion } from '@/lib/acciones'
import { avisarGrupo, enSegundoPlano } from '@/lib/push'

/**
 * Todo va con la sesión de la persona: son las políticas y las funciones de la
 * base (migraciones 20261202 y 20261212) las que deciden quién puede qué. La
 * clave de servicio solo se usa para el almacenamiento de archivos, que no
 * tiene políticas, y siempre DESPUÉS de comprobar con la sesión que se puede.
 */
const BUCKET = 'grupos'

function rutas(grupoId: string) {
  revalidatePath('/dashboard/grupos')
  revalidatePath(`/dashboard/grupos/${grupoId}`, 'layout')
  revalidatePath('/dashboard/chats')
}

export async function crearGrupo(datos: {
  organizacionId: string
  hashtagId: string
  nombre: string
  descripcion: string
  acceso: Acceso
  bienvenida: string
}): Promise<ResultadoAccion> {
  const user = await getUser()
  if (!user) return { error: 'No autenticado' }

  const v = validarGrupo(datos)
  if (!v.ok) return { error: v.error }

  const supabase = await createClient()
  const { data: id, error } = await supabase.rpc('crear_grupo', {
    p_organizacion: datos.organizacionId,
    p_hashtag: v.valor.hashtagId,
    p_nombre: v.valor.nombre,
    p_descripcion: v.valor.descripcion,
    p_abierto: v.valor.abierto,
    p_solicitud: v.valor.solicitud,
    p_bienvenida: v.valor.bienvenida,
  })
  if (error || !id) {
    console.error('crear_grupo failed:', error)
    return { error: mensajeDe(error, 'No se pudo crear el grupo.') }
  }

  revalidatePath('/dashboard/grupos')
  redirect(`/dashboard/grupos/${id}`)
}

/** Entrar exige haber marcado la casilla: la base apunta cuándo. */
export async function unirseAGrupo(grupoId: string, codigo: string | null, acepto: boolean): Promise<ResultadoAccion> {
  const user = await getUser()
  if (!user) return { error: 'No autenticado' }
  if (!acepto) return { error: 'Para entrar tienes que aceptar cómo funciona el grupo.' }

  const supabase = await createClient()
  const { error } = await supabase.rpc('unirse_a_grupo', { p_grupo: grupoId, p_codigo: codigo || null })
  if (error) {
    console.error('unirse_a_grupo failed:', error)
    return { error: mensajeDe(error, 'No se pudo entrar en el grupo.') }
  }

  rutas(grupoId)
  return { success: true }
}

export async function salirDeGrupo(grupoId: string): Promise<ResultadoAccion> {
  const user = await getUser()
  if (!user) return { error: 'No autenticado' }

  const supabase = await createClient()
  const { error } = await supabase.rpc('salir_de_grupo', { p_grupo: grupoId })
  if (error) {
    console.error('salir_de_grupo failed:', error)
    return { error: mensajeDe(error, 'No se pudo salir del grupo.') }
  }

  rutas(grupoId)
  redirect('/dashboard/grupos')
}

export async function enviarAGrupo(grupoId: string, contenido: string): Promise<ResultadoAccion> {
  const user = await getUser()
  if (!user) return { error: 'No autenticado' }

  const v = validarMensaje(contenido)
  if (!v.ok) return { error: v.error }

  const supabase = await createClient()
  const { data: fila, error } = await supabase
    .from('grupo_mensajes')
    .insert({ grupo_id: grupoId, autor_id: user.id, contenido: v.valor })
    .select('id')
    .single()
  if (error) {
    console.error('enviarAGrupo failed:', error)
    return { error: mensajeDe(error, 'No se pudo enviar. Inténtalo de nuevo en un rato.') }
  }

  // Si suena a riesgo, la asociación se entera por correo (sin el
  // texto). La detección es la misma que enseña el aviso del 112 al escribir.
  if (fila && hayRiesgo(v.valor)) {
    const { error: e } = await supabase.rpc('avisar_riesgo_grupo', { p_mensaje: fila.id })
    if (e) console.error('avisar_riesgo_grupo failed:', e)
  }

  // Aviso al móvil de los demás miembros, después de responder.
  enSegundoPlano(() => avisarGrupo(grupoId, user.id))

  revalidatePath(`/dashboard/grupos/${grupoId}`)
  revalidatePath('/dashboard/chats')
  return { success: true }
}

/** Como en los chats: se llama desde el navegador al ver el grupo, no al renderizarlo. */
export async function marcarGrupoLeido(grupoId: string): Promise<void> {
  const user = await getUser()
  if (!user) return

  const supabase = await createClient()
  const { error } = await supabase.rpc('marcar_grupo_leido', { p_grupo: grupoId })
  if (error) {
    console.error('marcar_grupo_leido failed:', error)
    return
  }
  revalidatePath('/dashboard')
  revalidatePath('/dashboard/chats')
  revalidatePath('/dashboard/grupos')
  revalidatePath('/feed')
}

export async function ocultarMensajeGrupo(grupoId: string, mensajeId: number, ocultar: boolean): Promise<ResultadoAccion> {
  const user = await getUser()
  if (!user) return { error: 'No autenticado' }

  const supabase = await createClient()
  const { error } = await supabase.rpc('ocultar_mensaje_grupo', { p_mensaje: mensajeId, p_ocultar: ocultar })
  if (error) {
    console.error('ocultar_mensaje_grupo failed:', error)
    return { error: mensajeDe(error, 'No se pudo cambiar el mensaje.') }
  }
  rutas(grupoId)
  return { success: true }
}

export async function reportarMensajeGrupo(mensajeId: number, motivo: string, descripcion?: string): Promise<ResultadoAccion> {
  const user = await getUser()
  if (!user) return { error: 'No autenticado' }
  const invalido = validarReporte(motivo, descripcion)
  if (invalido) return { error: invalido }

  const supabase = await createClient()
  const { error } = await supabase.rpc('reportar_mensaje_grupo', {
    p_mensaje: mensajeId,
    p_motivo: motivo,
    p_descripcion: descripcion?.trim() || null,
  })
  if (error) {
    console.error('reportar_mensaje_grupo failed:', error)
    return { error: 'No se pudo enviar el reporte.' }
  }
  return { success: true }
}

export async function expulsarDeGrupo(grupoId: string, perfilId: string): Promise<ResultadoAccion> {
  const user = await getUser()
  if (!user) return { error: 'No autenticado' }

  const supabase = await createClient()
  const { error } = await supabase.rpc('expulsar_de_grupo', { p_grupo: grupoId, p_perfil: perfilId })
  if (error) {
    console.error('expulsar_de_grupo failed:', error)
    return { error: mensajeDe(error, 'No se pudo sacar a esa persona.') }
  }
  rutas(grupoId)
  return { success: true }
}

/**
 * Sube un enlace o un archivo. El archivo va al almacenamiento con la clave de
 * servicio, pero solo si la sesión de la persona confirma antes que está en el
 * grupo; y la fila la inserta la propia sesión, así que la política de la base
 * vuelve a comprobarlo. Si la fila falla, el archivo se borra.
 */
export async function subirMaterial(formData: FormData): Promise<ResultadoAccion> {
  const user = await getUser()
  if (!user) return { error: 'No autenticado' }

  const grupoId = String(formData.get('grupoId') ?? '')
  const archivo = formData.get('archivo')
  const fichero = archivo instanceof File && archivo.size > 0 ? archivo : null

  const v = validarMaterial({
    titulo: formData.get('titulo'),
    url: formData.get('url'),
    archivo: fichero ? { name: fichero.name, type: fichero.type, size: fichero.size } : null,
  })
  if (!v.ok) return { error: v.error }

  const supabase = await createClient()
  const { data: dentro } = await supabase.rpc('es_miembro_grupo', { p_grupo: grupoId })
  if (!dentro) return { error: 'Tienes que estar en el grupo para compartir material.' }

  let ruta: string | null = null
  const admin = createAdminClient()

  if (v.valor.tipo === 'archivo' && fichero) {
    ruta = rutaArchivo(grupoId, v.valor.nombre, randomUUID())
    const { error: subida } = await admin.storage
      .from(BUCKET)
      .upload(ruta, Buffer.from(await fichero.arrayBuffer()), { contentType: v.valor.mime, upsert: false })
    if (subida) {
      console.error('subirMaterial upload failed:', subida)
      return { error: 'No se pudo subir el archivo.' }
    }
  }

  const { error } = await supabase.from('grupo_materiales').insert({
    grupo_id: grupoId,
    autor_id: user.id,
    titulo: v.valor.titulo,
    url: v.valor.tipo === 'enlace' ? v.valor.url : null,
    archivo_path: ruta,
    archivo_nombre: v.valor.tipo === 'archivo' ? v.valor.nombre.slice(0, 200) : null,
  })
  if (error) {
    console.error('subirMaterial insert failed:', error)
    if (ruta) await admin.storage.from(BUCKET).remove([ruta])
    return { error: 'No se pudo guardar el material.' }
  }

  revalidatePath(`/dashboard/grupos/${grupoId}/material`)
  return { success: true }
}

/** La organización publica lo pendiente, o lo retira (y con ello su archivo). */
export async function revisarMaterial(grupoId: string, materialId: string, publicar: boolean): Promise<ResultadoAccion> {
  const user = await getUser()
  if (!user) return { error: 'No autenticado' }

  const supabase = await createClient()
  const { data: ruta, error } = await supabase.rpc('revisar_material_grupo', { p_material: materialId, p_publicar: publicar })
  if (error) {
    console.error('revisar_material_grupo failed:', error)
    return { error: mensajeDe(error, 'No se pudo revisar el material.') }
  }
  if (ruta) await createAdminClient().storage.from(BUCKET).remove([ruta])

  revalidatePath(`/dashboard/grupos/${grupoId}/material`)
  return { success: true }
}

export async function borrarMaterial(grupoId: string, materialId: string): Promise<ResultadoAccion> {
  const user = await getUser()
  if (!user) return { error: 'No autenticado' }

  const supabase = await createClient()
  const { data: ruta, error } = await supabase.rpc('borrar_material_grupo', { p_material: materialId })
  if (error) {
    console.error('borrar_material_grupo failed:', error)
    return { error: mensajeDe(error, 'No se pudo borrar el material.') }
  }
  if (ruta) await createAdminClient().storage.from(BUCKET).remove([ruta])

  revalidatePath(`/dashboard/grupos/${grupoId}/material`)
  return { success: true }
}

// ─── solicitudes para entrar ──────────────────────────────────────────────

/** Pedir entrar también exige aceptar las condiciones: valen desde ahora. */
export async function solicitarEntrada(grupoId: string, acepto: boolean): Promise<ResultadoAccion> {
  const user = await getUser()
  if (!user) return { error: 'No autenticado' }
  if (!acepto) return { error: 'Para pedir entrar tienes que aceptar cómo funciona el grupo.' }
  const supabase = await createClient()
  const { error } = await supabase.rpc('solicitar_entrada_grupo', { p_grupo: grupoId })
  if (error) {
    console.error('solicitar_entrada_grupo failed:', error)
    return { error: mensajeDe(error, 'No se pudo enviar la solicitud.') }
  }
  rutas(grupoId)
  return { success: true }
}

export async function retirarSolicitud(grupoId: string): Promise<ResultadoAccion> {
  const user = await getUser()
  if (!user) return { error: 'No autenticado' }
  const supabase = await createClient()
  const { error } = await supabase.rpc('retirar_solicitud_grupo', { p_grupo: grupoId })
  if (error) return { error: mensajeDe(error, 'No se pudo retirar.') }
  rutas(grupoId)
  return { success: true }
}

export async function responderSolicitud(grupoId: string, perfilId: string, aceptar: boolean): Promise<ResultadoAccion> {
  const user = await getUser()
  if (!user) return { error: 'No autenticado' }
  const supabase = await createClient()
  const { error } = await supabase.rpc('responder_solicitud_grupo', { p_grupo: grupoId, p_perfil: perfilId, p_aceptar: aceptar })
  if (error) {
    console.error('responder_solicitud_grupo failed:', error)
    return { error: mensajeDe(error, 'No se pudo responder.') }
  }
  rutas(grupoId)
  return { success: true }
}

// ─── lo que ajusta quien lleva el grupo ───────────────────────────────────

export async function ajustesGrupo(grupoId: string, acceso: Acceso, bienvenida: string): Promise<ResultadoAccion> {
  const user = await getUser()
  if (!user) return { error: 'No autenticado' }
  const limpia = bienvenida.trim()
  if (limpia.length > 500) return { error: 'La bienvenida es demasiado larga (máximo 500).' }
  const supabase = await createClient()
  const { error } = await supabase.rpc('ajustes_grupo', {
    p_grupo: grupoId,
    p_abierto: acceso === 'abierto',
    p_solicitud: acceso === 'solicitud',
    p_bienvenida: limpia || null,
  })
  if (error) {
    console.error('ajustes_grupo failed:', error)
    return { error: mensajeDe(error, 'No se pudo guardar.') }
  }
  rutas(grupoId)
  revalidatePath('/asociaciones/[slug]', 'page')
  return { success: true }
}

/** Fija el aviso (o lo quita, con el texto vacío). `correo`: avisar a los miembros. */
export async function fijarAviso(grupoId: string, texto: string, correo: boolean): Promise<ResultadoAccion & { avisados?: number }> {
  const user = await getUser()
  if (!user) return { error: 'No autenticado' }
  const limpio = texto.trim()
  if (limpio.length > LIMITE_AVISO) return { error: `El aviso es demasiado largo (máximo ${LIMITE_AVISO}).` }
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('fijar_aviso_grupo', { p_grupo: grupoId, p_texto: limpio || null, p_correo: correo })
  if (error) {
    console.error('fijar_aviso_grupo failed:', error)
    return { error: mensajeDe(error, 'No se pudo fijar el aviso.') }
  }
  rutas(grupoId)
  return { success: true, avisados: data ?? 0 }
}

// ─── encuestas ────────────────────────────────────────────────────────────

export async function crearEncuesta(grupoId: string, pregunta: string, opciones: string[]): Promise<ResultadoAccion> {
  const user = await getUser()
  if (!user) return { error: 'No autenticado' }
  const v = validarEncuesta({ pregunta, opciones })
  if (!v.ok) return { error: v.error }
  const supabase = await createClient()
  const { error } = await supabase.rpc('crear_encuesta_grupo', { p_grupo: grupoId, p_pregunta: v.valor.pregunta, p_opciones: v.valor.opciones })
  if (error) {
    console.error('crear_encuesta_grupo failed:', error)
    return { error: mensajeDe(error, 'No se pudo crear la encuesta.') }
  }
  rutas(grupoId)
  return { success: true }
}

export async function votarEncuesta(grupoId: string, encuestaId: string, opcion: number): Promise<ResultadoAccion> {
  const user = await getUser()
  if (!user) return { error: 'No autenticado' }
  const supabase = await createClient()
  const { error } = await supabase.rpc('votar_encuesta', { p_encuesta: encuestaId, p_opcion: opcion })
  if (error) return { error: mensajeDe(error, 'No se pudo votar.') }
  revalidatePath(`/dashboard/grupos/${grupoId}/tablon`)
  return { success: true }
}

export async function cerrarEncuesta(grupoId: string, encuestaId: string): Promise<ResultadoAccion> {
  const user = await getUser()
  if (!user) return { error: 'No autenticado' }
  const supabase = await createClient()
  const { error } = await supabase.rpc('cerrar_encuesta', { p_encuesta: encuestaId })
  if (error) return { error: mensajeDe(error, 'No se pudo cerrar.') }
  revalidatePath(`/dashboard/grupos/${grupoId}/tablon`)
  return { success: true }
}
