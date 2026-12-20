'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { createClient, getUser } from '@/lib/supabase/server'
import {
  respuestaValida,
  validarAlta,
  validarFicha,
  validarRecursos,
  validarRespuestasGuardadas,
  validarUrlColabora,
} from '@/lib/asociaciones'
import { VERSION_TEXTOS_LEGALES } from '@/lib/legal'
import { mensajeDe, type ResultadoAccion } from '@/lib/acciones'
import { miAsociacion } from '@/lib/asociaciones-servidor'
import { createAdminClient } from '@/lib/supabase/admin'
import { modalidadValida, provinciaValida } from '@/lib/provincias'
import { randomUUID } from 'node:crypto'

/**
 * Todo con la sesión de la persona: las funciones de la base (migración
 * 20261212) deciden quién puede qué.
 */
function rutas(slug?: string | null) {
  revalidatePath('/dashboard/asociacion')
  revalidatePath('/dashboard/perfil')
  revalidatePath('/dashboard/grupos')
  revalidatePath('/asociaciones')
  // La portada es estática (se regenera cada hora): sin esto, un logo nuevo o
  // un cambio de nombre tardaba hasta una hora en verse.
  revalidatePath('/')
  if (slug) revalidatePath(`/asociaciones/${slug}`)
}

/**
 * El alta. La cuenta tiene que ser nueva (sin perfil): la de una asociación va
 * aparte de la de cualquier persona. Quien la da de alta declara que puede
 * hacerlo en nombre de la entidad y acepta los textos.
 */
export async function altaAsociacion(datos: {
  nombre: string
  nombreLegal: string
  cif?: string
  web: string
  email: string
  descripcion: string
  temas: string[]
  representa: boolean
  aceptaTextos: boolean
}): Promise<ResultadoAccion> {
  const user = await getUser()
  if (!user) return { error: 'No autenticado' }
  if (datos.representa !== true || datos.aceptaTextos !== true) {
    return { error: 'Marca las dos casillas para continuar.' }
  }

  const v = validarAlta(datos)
  if (!v.ok) return { error: v.error }

  const supabase = await createClient()
  const { error } = await supabase.rpc('solicitar_alta_asociacion', {
    p_nombre: v.valor.nombre,
    p_nombre_legal: v.valor.nombreLegal,
    p_cif: v.valor.cif,
    p_web: v.valor.web,
    p_email: v.valor.email,
    p_descripcion: v.valor.descripcion,
    p_temas: v.valor.temas,
    p_slug: v.valor.slug,
    p_version: VERSION_TEXTOS_LEGALES,
  })
  if (error) {
    console.error('solicitar_alta_asociacion failed:', error)
    if (error.code === '23505') return { error: 'Ya hay una cuenta con ese nombre. Si es la vuestra, escríbenos.' }
    return { error: mensajeDe(error, 'No se pudo enviar el alta. Inténtalo de nuevo.') }
  }

  redirect('/dashboard/asociacion')
}

export async function actualizarFicha(datos: {
  web: string
  email: string
  descripcion: string
  temas: string[]
  provincia?: string
  modalidad?: string
}): Promise<ResultadoAccion> {
  const user = await getUser()
  if (!user) return { error: 'No autenticado' }

  const v = validarFicha(datos)
  if (!v.ok) return { error: v.error }

  const supabase = await createClient()
  const { error } = await supabase.rpc('actualizar_asociacion', {
    p_web: v.valor.web,
    p_email: v.valor.email,
    p_descripcion: v.valor.descripcion,
    p_temas: v.valor.temas,
    // De opción cerrada: lo que no está en la lista se guarda vacío.
    p_provincia: provinciaValida(datos.provincia),
    p_modalidad: modalidadValida(datos.modalidad),
  })
  if (error) {
    console.error('actualizar_asociacion failed:', error)
    return { error: mensajeDe(error, 'No se pudo guardar.') }
  }

  rutas((await miAsociacion(user.id))?.slug)
  return { success: true }
}

/** «Buscamos voluntarios», el enlace para colaborar y cuánto tarda en responder. */
export async function actualizarFichaExtra(datos: {
  buscaVoluntarios: boolean
  urlColabora: string
  respuesta: string
}): Promise<ResultadoAccion> {
  const user = await getUser()
  if (!user) return { error: 'No autenticado' }
  const url = validarUrlColabora(datos.urlColabora)
  if (!url.ok) return { error: url.error }
  const supabase = await createClient()
  const { error } = await supabase.rpc('actualizar_asociacion_extra', {
    p_busca_voluntarios: Boolean(datos.buscaVoluntarios),
    p_url_colabora: url.valor,
    p_respuesta: respuestaValida(datos.respuesta),
  })
  if (error) {
    console.error('actualizar_asociacion_extra failed:', error)
    return { error: mensajeDe(error, 'No se pudo guardar.') }
  }
  rutas((await miAsociacion(user.id))?.slug)
  revalidatePath('/dashboard')
  return { success: true }
}

/** Las respuestas guardadas para contestar mensajes (hasta 3). */
export async function guardarRespuestas(textos: string[]): Promise<ResultadoAccion> {
  const user = await getUser()
  if (!user) return { error: 'No autenticado' }
  const v = validarRespuestasGuardadas(textos)
  if (!v.ok) return { error: v.error }
  const supabase = await createClient()
  const { error } = await supabase.rpc('guardar_respuestas', { p_textos: v.valor })
  if (error) {
    console.error('guardar_respuestas failed:', error)
    return { error: mensajeDe(error, 'No se pudieron guardar.') }
  }
  revalidatePath('/dashboard/perfil')
  return { success: true }
}

/** Fija (o suelta, con null) una publicación propia en la ficha. */
export async function fijarPublicacion(postId: string | null): Promise<ResultadoAccion> {
  const user = await getUser()
  if (!user) return { error: 'No autenticado' }
  const supabase = await createClient()
  const { error } = await supabase.rpc('fijar_publicacion', { p_post: postId })
  if (error) {
    console.error('fijar_publicacion failed:', error)
    return { error: mensajeDe(error, 'No se pudo fijar.') }
  }
  rutas((await miAsociacion(user.id))?.slug)
  revalidatePath('/feed')
  return { success: true }
}

export async function guardarRecursos(lista: { titulo: string; url: string }[]): Promise<ResultadoAccion> {
  const user = await getUser()
  if (!user) return { error: 'No autenticado' }
  const v = validarRecursos(lista)
  if (!v.ok) return { error: v.error }
  const supabase = await createClient()
  const { error } = await supabase.rpc('guardar_recursos', { p_recursos: v.valor })
  if (error) {
    console.error('guardar_recursos failed:', error)
    return { error: mensajeDe(error, 'No se pudo guardar.') }
  }
  rutas((await miAsociacion(user.id))?.slug)
  return { success: true }
}

// ─── el logo ──────────────────────────────────────────────────────────────

const LOGOS = 'logos'
const TIPOS_LOGO: Record<string, string> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' }
const MAX_LOGO = 1024 * 1024

/**
 * Sube el logo de la asociación. El archivo lo sube el servidor con la clave
 * de servicio (el bucket no tiene políticas de escritura) y SOLO después de
 * comprobar que esta cuenta es una asociación; la URL la guarda la base, que
 * vuelve a comprobarlo y solo acepta una de su carpeta. Los logos anteriores
 * se borran: queda uno.
 */
export async function subirLogo(formData: FormData): Promise<ResultadoAccion> {
  const user = await getUser()
  if (!user) return { error: 'No autenticado' }
  const org = await miAsociacion(user.id)
  if (!org || (org.estado !== 'pendiente' && org.estado !== 'aprobada')) return { error: 'Solo la cuenta de una asociación puede poner logo.' }

  const archivo = formData.get('logo')
  if (!(archivo instanceof File) || archivo.size === 0) return { error: 'Elige una imagen.' }
  const ext = TIPOS_LOGO[archivo.type]
  if (!ext) return { error: 'El logo tiene que ser PNG, JPG o WebP.' }
  if (archivo.size > MAX_LOGO) return { error: 'El logo pesa demasiado (máximo 1 MB).' }

  const admin = createAdminClient()
  const ruta = `${user.id}/${randomUUID()}.${ext}`
  const { error: subida } = await admin.storage
    .from(LOGOS)
    .upload(ruta, Buffer.from(await archivo.arrayBuffer()), { contentType: archivo.type, upsert: false })
  if (subida) {
    console.error('subirLogo upload failed:', subida)
    return { error: 'No se pudo subir el logo.' }
  }
  const url = admin.storage.from(LOGOS).getPublicUrl(ruta).data.publicUrl

  const supabase = await createClient()
  const { error } = await supabase.rpc('poner_logo_asociacion', { p_url: url })
  if (error) {
    console.error('poner_logo_asociacion failed:', error)
    await admin.storage.from(LOGOS).remove([ruta])
    return { error: mensajeDe(error, 'No se pudo guardar el logo.') }
  }

  await borrarLogosMenos(user.id, ruta)
  rutas(org.slug)
  return { success: true }
}

export async function quitarLogo(): Promise<ResultadoAccion> {
  const user = await getUser()
  if (!user) return { error: 'No autenticado' }
  const org = await miAsociacion(user.id)
  if (!org) return { error: 'Solo la cuenta de una asociación puede quitar su logo.' }
  const supabase = await createClient()
  const { error } = await supabase.rpc('poner_logo_asociacion', { p_url: null })
  if (error) return { error: mensajeDe(error, 'No se pudo quitar el logo.') }
  await borrarLogosMenos(user.id, null)
  rutas(org.slug)
  return { success: true }
}

/** Borra los logos de la carpeta de la asociación salvo `queda`. */
async function borrarLogosMenos(orgId: string, queda: string | null) {
  const admin = createAdminClient()
  const { data } = await admin.storage.from(LOGOS).list(orgId)
  const sobran = (data ?? []).map((f) => `${orgId}/${f.name}`).filter((r) => r !== queda)
  if (sobran.length) await admin.storage.from(LOGOS).remove(sobran)
}
