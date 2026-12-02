'use server'

import { randomUUID } from 'node:crypto'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { createClient, getUser } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { MOTIVOS_REPORTE_GRUPO, rutaArchivo, validarGrupo, validarMaterial, validarMensajeGrupo } from '@/lib/grupos'

/**
 * Todo va con la sesión de la persona: son las políticas y las funciones de la
 * base (migración 20261202) las que deciden quién puede qué. La clave de
 * servicio solo se usa para el almacenamiento de archivos, que no tiene
 * políticas, y siempre DESPUÉS de comprobar con la sesión que se puede.
 */
type Res = { success?: boolean; error?: string }

const BUCKET = 'grupos'

function rutas(grupoId: string) {
  revalidatePath('/dashboard/grupos')
  revalidatePath(`/dashboard/grupos/${grupoId}`, 'layout')
  revalidatePath('/dashboard/chats')
}

/** Los errores de las funciones de la base ya vienen en español y para la persona. */
function mensajeDe(error: { message?: string } | null, porDefecto: string) {
  const m = error?.message ?? ''
  return /^[A-ZÁÉÍÓÚ¿]/.test(m) && !m.includes('violates') && m.length < 120 ? m : porDefecto
}

export async function crearGrupo(datos: {
  hashtagId: string
  nombre: string
  descripcion: string
  abierto: boolean
}): Promise<Res> {
  const user = await getUser()
  if (!user) return { error: 'No autenticado' }

  const v = validarGrupo(datos)
  if (!v.ok) return { error: v.error }

  const supabase = await createClient()
  const { data: id, error } = await supabase.rpc('crear_grupo', {
    p_hashtag: v.valor.hashtagId,
    p_nombre: v.valor.nombre,
    p_descripcion: v.valor.descripcion,
    p_abierto: v.valor.abierto,
  })
  if (error || !id) {
    console.error('crear_grupo failed:', error)
    return { error: mensajeDe(error, 'No se pudo crear el grupo.') }
  }

  revalidatePath('/dashboard/grupos')
  redirect(`/dashboard/grupos/${id}`)
}

/** Entrar exige haber marcado la casilla: la base apunta cuándo. */
export async function unirseAGrupo(grupoId: string, codigo: string | null, acepto: boolean): Promise<Res> {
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

export async function salirDeGrupo(grupoId: string): Promise<Res> {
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

export async function enviarAGrupo(grupoId: string, contenido: string): Promise<Res> {
  const user = await getUser()
  if (!user) return { error: 'No autenticado' }

  const v = validarMensajeGrupo(contenido)
  if (!v.ok) return { error: v.error }

  const supabase = await createClient()
  const { error } = await supabase.from('grupo_mensajes').insert({ grupo_id: grupoId, autor_id: user.id, contenido: v.valor })
  if (error) {
    console.error('enviarAGrupo failed:', error)
    return { error: mensajeDe(error, 'No se pudo enviar. Inténtalo de nuevo en un rato.') }
  }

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

export async function ocultarMensajeGrupo(grupoId: string, mensajeId: number, ocultar: boolean): Promise<Res> {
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

export async function reportarMensajeGrupo(mensajeId: number, motivo: string, descripcion?: string): Promise<Res> {
  const user = await getUser()
  if (!user) return { error: 'No autenticado' }
  if (!(MOTIVOS_REPORTE_GRUPO as readonly string[]).includes(motivo)) return { error: 'Elige un motivo.' }
  if (motivo === 'Otro' && !descripcion?.trim()) return { error: 'Cuéntanos el motivo.' }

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

export async function expulsarDeGrupo(grupoId: string, perfilId: string): Promise<Res> {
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
export async function subirMaterial(formData: FormData): Promise<Res> {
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
export async function revisarMaterial(grupoId: string, materialId: string, publicar: boolean): Promise<Res> {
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

export async function borrarMaterial(grupoId: string, materialId: string): Promise<Res> {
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
