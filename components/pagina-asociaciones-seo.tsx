import Link from 'next/link'
import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { MapPin } from 'lucide-react'
import { MarcoPublico } from '@/components/marco-publico'
import { Pagina, CabeceraPagina } from '@/components/pagina'
import { TarjetaAsociacion } from '@/components/tarjeta-asociacion'
import { asociacionesPublicas } from '@/lib/asociaciones-publicas'
import { filtrar, resolverFiltro, rutaSeo, tituloSeo } from '@/lib/asociaciones-seo'

type Params = { tema?: string; provincia?: string }

export async function metadataSeo(p: Params): Promise<Metadata> {
  const todas = await asociacionesPublicas()
  const f = resolverFiltro(todas, p.tema, p.provincia)
  if (!f || filtrar(todas, f).length === 0) return { title: 'Asociaciones' }
  const titulo = tituloSeo(f)
  return {
    title: titulo,
    description: `${titulo} que acompañan en metoo: grupos de apoyo entre iguales, encuentros y recursos. Revisadas por metoo.`,
    alternates: { canonical: rutaSeo({ tema: f.tema?.slug, provincia: f.provincia }) },
  }
}

/** La página por tema, por provincia o por las dos cosas. */
export async function PaginaAsociacionesSeo(p: Params) {
  const todas = await asociacionesPublicas()
  const f = resolverFiltro(todas, p.tema, p.provincia)
  if (!f) notFound()
  const lista = filtrar(todas, f)
  if (lista.length === 0) notFound()

  // Para seguir navegando: con el mismo tema, otras provincias; o en la misma
  // provincia, otros temas. Solo las que tienen alguna.
  const otras = f.tema
    ? [...new Set(filtrar(todas, { tema: f.tema, provincia: null }).map((a) => a.provincia).filter((x): x is string => Boolean(x)))]
        .filter((x) => x !== f.provincia)
        .sort((a, b) => a.localeCompare(b, 'es'))
        .map((prov) => ({ href: rutaSeo({ tema: f.tema!.slug, provincia: prov }), texto: prov }))
    : [...new Map(lista.flatMap((a) => a.temas).map((t) => [t.slug, t])).values()]
        .sort((a, b) => a.label.localeCompare(b.label, 'es'))
        .map((t) => ({ href: rutaSeo({ tema: t.slug, provincia: f.provincia }), texto: t.label }))

  return (
    <MarcoPublico>
      <Pagina ancho="ancho">
        <CabeceraPagina titulo={tituloSeo(f)} siempreVisible>
          {lista.length === 1 ? 'Una entidad que acompaña' : `${lista.length} entidades que acompañan`} en metoo
          {f.tema ? ` en #${f.tema.label}` : ''}
          {f.provincia ? `, con sede en ${f.provincia}` : ''}. Las revisamos antes de que aparezcan aquí, y cada una lleva sus
          propios grupos.
        </CabeceraPagina>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {lista.map((a) => (
            <TarjetaAsociacion key={a.slug} a={a} />
          ))}
        </div>

        {otras.length > 0 && (
          <nav aria-label={f.tema ? 'En otras provincias' : 'Por tema'} className="flex flex-wrap items-center gap-2 text-sm">
            {f.tema && <MapPin className="size-4 text-muted-foreground" />}
            <span className="text-muted-foreground">{f.tema ? 'También en:' : 'Por tema:'}</span>
            {otras.map((o) => (
              <Link key={o.href} href={o.href} className="rounded-full border border-border px-3 py-1 hover:bg-muted">
                {o.texto}
              </Link>
            ))}
          </nav>
        )}

        <p className="text-sm">
          <Link href="/asociaciones" className="text-muted-foreground underline hover:text-foreground">
            Ver todas las asociaciones
          </Link>
        </p>
      </Pagina>
    </MarcoPublico>
  )
}
