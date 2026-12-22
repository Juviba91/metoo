'use server'

import { borrarArchivosAsociacion } from '@/lib/archivos-asociacion'
import { createClient, getUser } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { headers } from 'next/headers'
import { destinoSeguro } from '@/lib/destino'
import type { ResultadoAccion } from '@/lib/acciones'

export async function signOut() {
  const supabase = await createClient()
  await supabase.auth.signOut()
  redirect('/')
}

export async function resendConfirmation(): Promise<ResultadoAccion> {
  const supabase = await createClient()
  const user = await getUser()
  if (!user?.email) return { error: 'No autenticado' }
  const { error } = await supabase.auth.resend({ type: 'signup', email: user.email })
  if (error) {
    console.error('Error resending confirmation email:', error)
    return { error: 'Error al enviar el correo' }
  }
  return { success: true }
}

/**
 * Autenticación desde el servidor.
 *
 * Antes estas tres llamadas se hacían con el cliente de navegador, y eso
 * obligaba a cargar el SDK entero de Supabase —realtime, websockets, storage,
 * edge functions— en la pantalla de login, que es lo primero que ve todo el
 * mundo al abrir la app: 459 KB de JavaScript frente a los 243 KB de una
 * página estática. Aquí no hace falta nada de eso en el navegador.
 */
export async function signIn(
  email: string,
  password: string,
): Promise<ResultadoAccion> {
  const supabase = await createClient()
  const { error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) return { error: 'Email o contraseña incorrectos.' }
  return { success: true }
}

export async function signUp(
  email: string,
  password: string,
): Promise<{ needsVerification?: boolean; success?: boolean; error?: string }> {
  const supabase = await createClient()
  const { data, error } = await supabase.auth.signUp({ email, password })

  if (error) {
    const msg = error.message.toLowerCase()
    if (msg.includes('already registered') || msg.includes('already exists')) {
      return { error: 'Ya existe una cuenta con ese email. Prueba a iniciar sesión.' }
    }
    if (msg.includes('password')) {
      return { error: 'La contraseña debe tener al menos 6 caracteres.' }
    }
    return { error: 'Error al crear la cuenta. Inténtalo de nuevo.' }
  }

  // Sin sesión significa que Supabase exige confirmar el correo antes de entrar
  if (!data.session) return { needsVerification: true }
  return { success: true }
}

/** El origen de la petición, armado en el servidor (ver requestPasswordReset). */
async function origenDeLaPeticion(): Promise<string> {
  const h = await headers()
  const host = h.get('host')
  const proto = h.get('x-forwarded-proto') ?? 'https'
  return host ? `${proto}://${host}` : ''
}

/**
 * Entrar o crear la cuenta con un enlace (y un código) por correo, sin
 * contraseña.
 *
 * Antes eran dos pasos con fricción: correo + contraseña, y luego confirmar el
 * correo. Con el enlace es uno solo —pulsarlo ya confirma el correo— y nadie
 * tiene que inventar ni recordar una contraseña. Si la cuenta no existe se
 * crea (`shouldCreateUser`). La contraseña sigue disponible para quien la
 * prefiera.
 */
export async function enviarEnlace(
  email: string,
  next?: string | null,
): Promise<ResultadoAccion> {
  const limpio = email.trim().toLowerCase()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(limpio)) return { error: 'Revisa el email.' }

  const supabase = await createClient()
  const origen = await origenDeLaPeticion()
  const destino = destinoSeguro(next)
  const { error } = await supabase.auth.signInWithOtp({
    email: limpio,
    options: {
      shouldCreateUser: true,
      emailRedirectTo: `${origen}/auth/callback?next=${encodeURIComponent(destino)}`,
    },
  })

  if (error) {
    console.error('signInWithOtp failed:', error)
    if (error.status === 429 || /rate limit/i.test(error.message)) {
      return { error: 'Hemos enviado demasiados correos seguidos. Espera un minuto y vuelve a probar.' }
    }
    return { error: 'No se pudo enviar el correo. Inténtalo de nuevo.' }
  }
  return { success: true }
}

/**
 * El código de 6 cifras del mismo correo. Sirve cuando el enlace se abre en
 * otro navegador (p. ej. dentro de la app de Gmail), donde el enlace no puede
 * completar el inicio de sesión.
 */
export async function verificarCodigo(
  email: string,
  codigo: string,
): Promise<ResultadoAccion> {
  const token = codigo.replace(/\D/g, '')
  if (token.length < 6) return { error: 'El código tiene 6 cifras.' }

  const supabase = await createClient()
  const { error } = await supabase.auth.verifyOtp({ email: email.trim().toLowerCase(), token, type: 'email' })
  if (error) return { error: 'Ese código no vale o ha caducado. Pide otro correo.' }
  return { success: true }
}

export async function requestPasswordReset(
  email: string,
): Promise<ResultadoAccion> {
  const supabase = await createClient()

  // El destino se arma en el servidor a partir de la cabecera de la petición:
  // aceptarlo del cliente permitiría redirigir el enlace del correo a otro
  // dominio.
  const h = await headers()
  const host = h.get('host')
  const proto = h.get('x-forwarded-proto') ?? 'https'
  const origin = host ? `${proto}://${host}` : ''

  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${origin}/auth/callback?next=/auth/reset`,
  })

  if (error) return { error: 'No se pudo enviar el enlace. Comprueba el email.' }
  return { success: true }
}

export async function updatePassword(
  password: string,
): Promise<ResultadoAccion> {
  const supabase = await createClient()
  const { error } = await supabase.auth.updateUser({ password })
  if (error) {
    return { error: 'No se pudo actualizar la contraseña. El enlace puede haber caducado.' }
  }
  return { success: true }
}

/**
 * Borra la cuenta de quien llama, y con ella todo lo suyo.
 *
 * El borrado lo hace `eliminar_mi_cuenta()` en la base de datos, que solo sabe
 * borrar la fila de `auth.uid()`. Aquí no hay ninguna clave capaz de borrar la
 * cuenta de otra persona, ni hace falta comprobar identidad: la comprobación la
 * hace Postgres con la sesión.
 */
export async function deleteAccount(): Promise<{ error?: string }> {
  const supabase = await createClient()
  const user = await getUser()
  if (!user) return { error: 'No autenticado' }

  const { error } = await supabase.rpc('eliminar_mi_cuenta')

  if (error) {
    console.error('Error al eliminar la cuenta:', error)
    return { error: 'No se pudo eliminar la cuenta. Inténtalo de nuevo o escríbenos.' }
  }

  // Solo después de que la base lo haya borrado, y solo la carpeta de quien llama.
  await borrarArchivosAsociacion(user.id)

  // Borrar el usuario invalida sus tokens, pero el navegador sigue guardando la
  // cookie: sin esto la siguiente página se renderiza con una sesión que ya no
  // corresponde a nadie.
  await supabase.auth.signOut()
  redirect('/?cuenta=eliminada')
}

export async function sendPasswordReset(): Promise<ResultadoAccion> {
  const supabase = await createClient()
  const user = await getUser()
  if (!user?.email) return { error: 'No autenticado' }

  const { error } = await supabase.auth.resetPasswordForEmail(user.email)
  if (error) return { error: error.message }
  return { success: true }
}
