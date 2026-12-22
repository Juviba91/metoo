import { createClient, type SupabaseClient } from '@supabase/supabase-js'

/**
 * Un cliente sin sesión ni cookies, para lo público: la portada, el sitemap y
 * las imágenes para compartir. Sin cookies a propósito: así esas páginas siguen
 * siendo estáticas (se regeneran cada cierto tiempo) y no pagan una ida a la
 * base por visita. Lee con el rol `anon`, o sea, lo que ya es público.
 *
 * Null si faltan las variables de entorno (p. ej. en un build sin base): quien
 * lo llama decide qué pintar entonces, y no revienta la compilación.
 */
export function clientePublico(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const clave = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!url || !clave) return null
  return createClient(url, clave, { auth: { persistSession: false, autoRefreshToken: false } })
}
