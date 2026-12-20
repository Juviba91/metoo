'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { createClient, getUser } from '@/lib/supabase/server'
import { validarEncuentro } from '@/lib/encuentros'
import { mensajeDe, type ResultadoAccion } from '@/lib/acciones'

/**
 * Encuentros con fecha y plazas (migración 20261213). Las funciones de la base
 * deciden quién puede qué y mandan los correos (al apuntarse y al cancelar).
 */
function rutas(id?: string) {
  revalidatePath('/dashboard/encuentros')
  if (id) revalidatePath(`/dashboard/encuentros/${id}`)
  revalidatePath('/dashboard/asociacion')
  revalidatePath('/asociaciones/[slug]', 'page')
}

export async function crearEncuentro(datos: {
  organizacionId: string
  grupoId: string
  titulo: string
  descripcion: string
  fecha: string
  hora: string
  duracion: string
  modalidad: string
  lugar: string
  plazas: string
}): Promise<ResultadoAccion> {
  const user = await getUser()
  if (!user) return { error: 'No autenticado' }
  const v = validarEncuentro(datos)
  if (!v.ok) return { error: v.error }

  const supabase = await createClient()
  const { data: id, error } = await supabase.rpc('crear_encuentro', {
    p_organizacion: v.valor.organizacionId,
    p_grupo: v.valor.grupoId,
    p_titulo: v.valor.titulo,
    p_descripcion: v.valor.descripcion,
    p_empieza: v.valor.empiezaEn,
    p_duracion: v.valor.duracion,
    p_modalidad: v.valor.modalidad,
    p_lugar: v.valor.lugar,
    p_plazas: v.valor.plazas,
  })
  if (error || !id) {
    console.error('crear_encuentro failed:', error)
    return { error: mensajeDe(error, 'No se pudo convocar.') }
  }
  rutas()
  if (v.valor.grupoId) revalidatePath(`/dashboard/grupos/${v.valor.grupoId}/tablon`)
  redirect(`/dashboard/encuentros/${id}`)
}

async function llamar(
  fn: 'apuntarse_encuentro' | 'desapuntarse_encuentro' | 'cancelar_encuentro' | 'apuntarse_espera' | 'salir_espera',
  id: string, porDefecto: string): Promise<ResultadoAccion> {
  const user = await getUser()
  if (!user) return { error: 'No autenticado' }
  const supabase = await createClient()
  const { error } = await supabase.rpc(fn, { p_encuentro: id })
  if (error) {
    console.error(`${fn} failed:`, error)
    return { error: mensajeDe(error, porDefecto) }
  }
  rutas(id)
  return { success: true }
}

export async function apuntarse(id: string) {
  return llamar('apuntarse_encuentro', id, 'No se pudo apuntar.')
}

export async function desapuntarse(id: string) {
  return llamar('desapuntarse_encuentro', id, 'No se pudo quitar.')
}

export async function cancelarEncuentro(id: string) {
  return llamar('cancelar_encuentro', id, 'No se pudo cancelar.')
}

/** Lista de espera de un encuentro lleno: si alguien suelta su plaza, pasa sola al primero. */
export async function apuntarseEspera(id: string) {
  return llamar('apuntarse_espera', id, 'No se pudo apuntar a la lista de espera.')
}

export async function salirEspera(id: string) {
  return llamar('salir_espera', id, 'No se pudo quitar de la lista de espera.')
}
