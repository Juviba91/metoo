import { clientePublico } from '@/lib/supabase/publico'

/**
 * Lo que comparten las dos imágenes que se generan de una asociación: la
 * tarjeta al pegar su enlace (`opengraph-image`) y la de stories (`story`).
 */
export type FichaImagen = { nombre: string; logo_url: string | null; provincia: string | null; temas: { label: string }[] }

/** Sin sesión, por la vista pública: las piden WhatsApp, Instagram… Null si no existe o falla. */
export async function fichaParaImagen(slug: string): Promise<FichaImagen | null> {
  const supabase = clientePublico()
  if (!supabase) return null
  try {
    const { data } = await supabase
      .from('asociaciones_publicas')
      .select('nombre, logo_url, provincia, temas')
      .eq('slug', slug)
      .maybeSingle()
    return (data as unknown as FichaImagen | null) ?? null
  } catch {
    return null
  }
}

/** satori no pinta WebP: con un logo WebP (o sin logo) salen las iniciales. */
export function logoParaImagen(url: string | null): string | null {
  return url && /\.(png|jpe?g)$/i.test(url) ? url : null
}
