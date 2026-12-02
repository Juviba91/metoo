import { redirect } from 'next/navigation'
import { getUser } from '@/lib/supabase/server'

/**
 * Quién es admin. Estaba copiado en seis ficheros: si cambiara, había que
 * acordarse de todos (y uno olvidado deja una puerta abierta).
 */
export const ADMIN_EMAIL = 'baygual91@gmail.com'

export function esAdmin(email: string | null | undefined): boolean {
  return email === ADMIN_EMAIL
}

/** Para páginas y acciones de admin: quien no lo es vuelve a la portada. */
export async function exigirAdmin() {
  const user = await getUser()
  if (!user || !esAdmin(user.email)) redirect('/')
  return user
}
