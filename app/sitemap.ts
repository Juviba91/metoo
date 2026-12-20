import type { MetadataRoute } from 'next'
import { createClient } from '@supabase/supabase-js'
import { URL_SITIO } from '@/lib/sitio'
import { rutasSeo } from '@/lib/asociaciones-seo'
import { slugProvincia } from '@/lib/provincias'

/**
 * Lo que se ofrece a los buscadores.
 *
 * Las guías estuvieron aquí y ya no: la nota legal de octubre de 2026 (medida
 * U-3) pide que no se indexen, porque un tema de salud y el momento en que
 * alguien lo cuenta pueden bastar para reconocer a una persona. Siguen siendo
 * públicas —se enlazan desde /guias— pero llevan `noindex`. El índice de /guias
 * sí está: solo dice qué temas tienen algo escrito.
 *
 * Las fichas de las asociaciones sí van: son entidades, no personas, y que se
 * encuentren es justo lo que buscan. Se leen sin sesión, por la vista pública.
 * También las páginas por tema y provincia que tienen alguna asociación.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const fichas = await fichasDeAsociaciones()
  return [
    { url: `${URL_SITIO}/`, changeFrequency: 'monthly', priority: 1 },
    { url: `${URL_SITIO}/guias`, changeFrequency: 'weekly', priority: 0.9 },
    { url: `${URL_SITIO}/asociaciones`, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${URL_SITIO}/asociaciones/alta`, changeFrequency: 'monthly', priority: 0.6 },
    { url: `${URL_SITIO}/encuentros`, changeFrequency: 'daily', priority: 0.7 },
    ...fichas,
    { url: `${URL_SITIO}/guidelines`, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${URL_SITIO}/privacidad`, changeFrequency: 'yearly', priority: 0.2 },
    { url: `${URL_SITIO}/terminos`, changeFrequency: 'yearly', priority: 0.2 },
    { url: `${URL_SITIO}/contacto`, changeFrequency: 'yearly', priority: 0.2 },
  ]
}

/** Las fichas nuevas entran sin esperar a un despliegue. */
export const revalidate = 3600

/** Si falla (o la vista aún no existe), el sitemap sale igual, sin fichas. */
async function fichasDeAsociaciones(): Promise<MetadataRoute.Sitemap> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const clave = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!url || !clave) return []
  try {
    const { data } = await createClient(url, clave, { auth: { persistSession: false } })
      .from('asociaciones_publicas')
      .select('slug, temas, provincia, encuentros')
    const filas = (data ?? []) as unknown as {
      slug: string
      temas: { slug: string; label: string }[]
      provincia: string | null
      encuentros: { empieza_en: string }[] | null
    }[]
    const ahora = new Date().toISOString()
    // «Encuentros de apoyo en <provincia>»: solo las que tienen alguno por venir.
    const conEncuentros = [
      ...new Set(
        filas
          .filter((a) => a.provincia && (a.encuentros ?? []).some((e) => e.empieza_en > ahora))
          .map((a) => a.provincia as string),
      ),
    ]
    return [
      ...filas.map((a) => ({
        url: `${URL_SITIO}/asociaciones/${a.slug}`,
        changeFrequency: 'monthly' as const,
        priority: 0.7,
      })),
      ...rutasSeo(filas.map((a) => ({ temas: a.temas ?? [], provincia: a.provincia }))).map((ruta) => ({
        url: `${URL_SITIO}${ruta}`,
        changeFrequency: 'weekly' as const,
        priority: 0.6,
      })),
      ...conEncuentros.map((p) => ({
        url: `${URL_SITIO}/encuentros/${slugProvincia(p)}`,
        changeFrequency: 'daily' as const,
        priority: 0.6,
      })),
    ]
  } catch {
    return []
  }
}
