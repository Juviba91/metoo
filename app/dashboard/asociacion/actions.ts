'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { createClient, getUser } from '@/lib/supabase/server'
import { validarAlta, validarFicha, validarRecursos } from '@/lib/asociaciones'
import { VERSION_TEXTOS_LEGALES } from '@/lib/legal'
import { mensajeDe, type ResultadoAccion } from '@/lib/acciones'
import { miAsociacion } from '@/lib/asociaciones-servidor'

/**
 * Todo con la sesión de la persona: las funciones de la base (migración
 * 20261212) deciden quién puede qué.
 */
function rutas(slug?: string | null) {
  revalidatePath('/dashboard/asociacion')
  revalidatePath('/dashboard/perfil')
  revalidatePath('/dashboard/grupos')
  revalidatePath('/asociaciones')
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

export async function actualizarFicha(datos: { web: string; email: string; descripcion: string; temas: string[] }): Promise<ResultadoAccion> {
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
  })
  if (error) {
    console.error('actualizar_asociacion failed:', error)
    return { error: mensajeDe(error, 'No se pudo guardar.') }
  }

  rutas((await miAsociacion(user.id))?.slug)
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
