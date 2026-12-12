'use server'

import { revalidatePath } from 'next/cache'
import { createAdminClient } from '@/lib/supabase/admin'
import { validarMensaje } from '@/lib/mensajes'
import { exigirAdmin } from '@/lib/admin'
import type { ResultadoAccion } from '@/lib/acciones'

/**
 * Escribe como equipo a una persona, la haya escrito antes o no. Va con la clave
 * de servicio: la base no deja a nadie más escribir como equipo. El aviso por
 * correo a la persona (sin lo escrito) lo manda un disparador.
 */
export async function responderComoEquipo(
  usuarioId: string,
  contenido: string,
): Promise<ResultadoAccion> {
  await exigirAdmin()

  const mensaje = validarMensaje(contenido)
  if (!mensaje.ok) return { error: mensaje.error }

  const admin = createAdminClient()

  const { data: perfil } = await admin
    .from('profiles')
    .select('id, deleted_at')
    .eq('id', usuarioId)
    .maybeSingle()
  if (!perfil || perfil.deleted_at) return { error: 'Esta persona ya no está en metoo.' }

  const { error } = await admin
    .from('mensajes_equipo')
    .insert({ usuario_id: usuarioId, del_equipo: true, contenido: mensaje.valor })

  if (error) {
    console.error('responderComoEquipo failed:', error)
    return { error: 'No se pudo enviar.' }
  }

  revalidatePath('/admin/mensajes')
  revalidatePath(`/admin/mensajes/${usuarioId}`)
  return { success: true }
}
