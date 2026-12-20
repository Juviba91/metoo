import type { AsociacionPublica } from '@/lib/asociaciones'
import { provinciaDeSlug, slugProvincia } from '@/lib/provincias'

/**
 * Las páginas por tema y provincia («Asociaciones de UCI neonatal en
 * Barcelona»): lo que busca la gente en Google y lo que hace que encuentre a
 * las asociaciones. Solo existen si hay alguna asociación que las llene: una
 * página vacía no ayuda a nadie y Google la castiga.
 */
export type FiltroSeo = { tema: { slug: string; label: string } | null; provincia: string | null }

export function resolverFiltro(todas: AsociacionPublica[], temaSlug?: string, provinciaSlug?: string): FiltroSeo | null {
  const tema = temaSlug ? (todas.flatMap((a) => a.temas).find((t) => t.slug === temaSlug) ?? null) : null
  if (temaSlug && !tema) return null
  const provincia = provinciaSlug ? provinciaDeSlug(provinciaSlug) : null
  if (provinciaSlug && !provincia) return null
  return { tema, provincia }
}

export function filtrar(todas: AsociacionPublica[], f: FiltroSeo): AsociacionPublica[] {
  return todas
    .filter((a) => !f.tema || a.temas.some((t) => t.slug === f.tema!.slug))
    .filter((a) => !f.provincia || a.provincia === f.provincia)
}

export function tituloSeo(f: FiltroSeo): string {
  return `Asociaciones${f.tema ? ` de ${f.tema.label}` : ''}${f.provincia ? ` en ${f.provincia}` : ''}`
}

export function rutaSeo(f: { tema?: string | null; provincia?: string | null }): string {
  if (f.tema && f.provincia) return `/asociaciones/tema/${f.tema}/${slugProvincia(f.provincia)}`
  if (f.tema) return `/asociaciones/tema/${f.tema}`
  if (f.provincia) return `/asociaciones/provincia/${slugProvincia(f.provincia)}`
  return '/asociaciones'
}

/** Todas las combinaciones con alguna asociación, para el sitemap. */
export function rutasSeo(todas: Pick<AsociacionPublica, 'temas' | 'provincia'>[]): string[] {
  const rutas = new Set<string>()
  for (const a of todas) {
    if (a.provincia) rutas.add(rutaSeo({ provincia: a.provincia }))
    for (const t of a.temas) {
      rutas.add(rutaSeo({ tema: t.slug }))
      if (a.provincia) rutas.add(rutaSeo({ tema: t.slug, provincia: a.provincia }))
    }
  }
  return [...rutas].sort()
}
