'use client'

import { useState } from 'react'
import { opcionesDeHashtag } from '@/lib/temas'
import { HeartHandshake, Search } from 'lucide-react'
import { ContactButton } from '@/components/contact-button'
import Link from 'next/link'
import { EstadoVacio } from '@/components/estado-vacio'
import { TituloSeccion } from '@/components/pagina'

type Hashtag = { id: string; slug: string; label: string }
type Match = {
  id: string
  /** Con qué papel se registró. De él dependen el vocabulario de etapa y de cómo acompaña. */
  role: string
  alias: string
  city: string | null
  bio: string | null
  stage: string | null
  support_modes: string[] | null
  profile_hashtags: { hashtags: Hashtag | null }[]
}

// Ocho filas (~80 px cada una): lo que antes eran seis tarjetas de ~165 px, que
// ya eran muchas antes de llegar a lo de debajo (asociaciones, guías).
const PAGINA = 8

export function DashboardMatches({
  matches,
  role,
  connectedTo,
  allHashtags = [],
  initialHashtag = null,
}: {
  matches: Match[]
  role: 'seeker' | 'volunteer'
  connectedTo: Record<string, string>
  allHashtags?: Hashtag[]
  /** Filtro con el que se llega desde /temas, por la URL. */
  initialHashtag?: string | null
}) {
  const [query, setQuery] = useState('')
  const [activeHashtag, setActiveHashtag] = useState<string | null>(initialHashtag)
  const [visibleCount, setVisibleCount] = useState(PAGINA)

  // `useState(initialHashtag)` se queda con el primer valor y NO ve los nuevos:
  // yendo de /temas al inicio con un tema, volviendo y entrando con otro, la
  // ruta es la misma y React reutiliza el componente, así que seguías viendo
  // filtrado el tema anterior. Es la trampa de siempre; se resincroniza en el
  // render, como en post-list y dashboard-matches.
  const [prevInitialHashtag, setPrevInitialHashtag] = useState(initialHashtag)
  if (prevInitialHashtag !== initialHashtag) {
    setPrevInitialHashtag(initialHashtag)
    setActiveHashtag(initialHashtag)
  }

  // Al cambiar los filtros se vuelve a la primera página. Se ajusta durante el
  // render en vez de con un efecto: hacerlo en useEffect encadena un render
  // extra con la lista larga ya pintada.
  const [prevFilters, setPrevFilters] = useState({ query, activeHashtag })
  if (prevFilters.query !== query || prevFilters.activeHashtag !== activeHashtag) {
    setPrevFilters({ query, activeHashtag })
    setVisibleCount(PAGINA)
  }

  // Count matches per hashtag
  const matchCountBySlug = matches.reduce<Record<string, number>>((acc, m) => {
    for (const ph of m.profile_hashtags ?? []) {
      const slug = ph.hashtags?.slug
      if (slug) acc[slug] = (acc[slug] ?? 0) + 1
    }
    return acc
  }, {})

  const hashtagOptions = opcionesDeHashtag(allHashtags, matchCountBySlug, activeHashtag)

  const filtered = matches.filter((m) => {
    const q = query.toLowerCase()
    const matchesText =
      !q ||
      m.alias.toLowerCase().includes(q) ||
      m.city?.toLowerCase().includes(q) ||
      m.bio?.toLowerCase().includes(q)
    const matchesTag =
      !activeHashtag ||
      (m.profile_hashtags ?? []).some((ph) => ph.hashtags?.slug === activeHashtag)
    return matchesText && matchesTag
  })

  const visible = filtered.slice(0, visibleCount)

  const cabecera = (
      <TituloSeccion>
        {/* Con icono, igual que «Guías»: si una sección lo lleva y la de al
            lado no, parece que falta algo. */}
        <HeartHandshake />
        {role === 'seeker' ? 'Voluntarios disponibles' : 'Personas que buscan apoyo'}
        {/* Sin el «(0)»: un cero al lado del título no informa de nada. */}
        {filtered.length > 0 && <span className="text-sm font-normal text-muted-foreground">({filtered.length})</span>}
      </TituloSeccion>
  )

  // Sin nadie en la lista, ni buscador ni filtros (no hay nada que buscar) y
  // una línea en vez del recuadro grande. Quien está a los dos lados veía dos
  // recuadros seguidos con el mismo «Todavía no hay personas disponibles».
  if (matches.length === 0) {
    return (
      <div>
        {cabecera}
        <p className="rounded-xl border border-dashed border-border px-4 py-3 text-sm text-muted-foreground">
          {role === 'seeker'
            ? 'Todavía no hay voluntarios en tus temas. En cuanto llegue alguien, aparecerá aquí.'
            : 'Ahora mismo nadie busca apoyo en tus temas. Cuando alguien lo necesite, aparecerá aquí.'}
        </p>
      </div>
    )
  }

  return (
    <div>
      {cabecera}

      {/* Hashtag filter chips */}
      {hashtagOptions.length > 0 && (
        <div className="mb-3">
          <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0" aria-label="Filtrar por tema">
            {hashtagOptions.map((h) => (
              <button
                key={h.slug}
                onClick={() => setActiveHashtag(activeHashtag === h.slug ? null : h.slug)}
                className={`flex shrink-0 items-center gap-1 rounded-full border px-3 py-1.5 text-xs transition-colors ${
                  activeHashtag === h.slug
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-border text-muted-foreground hover:border-foreground/40 hover:text-foreground'
                }`}
              >
                #{h.label}
                <span className={`tabular-nums ${activeHashtag === h.slug ? 'text-primary-foreground/70' : 'text-muted-foreground/60'}`}>
                  {matchCountBySlug[h.slug]}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Text search */}
      <div className="relative mb-4">
        <Search className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <input
          type="text"
          placeholder="Buscar por nombre o ciudad..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="w-full rounded-full border border-border bg-muted/30 py-2.5 pl-10 pr-4 text-sm outline-none focus:border-ring focus:bg-background focus:ring-2 focus:ring-ring/20"
        />
        {query && (
          <button
            onClick={() => setQuery('')}
            className="absolute right-3.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
          >
            ×
          </button>
        )}
      </div>

      {filtered.length > 0 ? (
        <>
          {/* Una fila por persona (~80 px): lo justo para decidir si escribir. La
              bio entera, la etapa y cómo acompaña están en el perfil. */}
          <ul className="grid gap-2 sm:grid-cols-2">
            {visible.map((match) => {
              const temas = (match.profile_hashtags ?? [])
                .map((ph) => ph.hashtags)
                .filter((h): h is Hashtag => Boolean(h))
              const resumen = [
                temas
                  .slice(0, 2)
                  .map((t) => `#${t.label}`)
                  .join(' '),
                match.city,
              ]
                .filter(Boolean)
                .join(' · ')
              return (
                <li key={match.id} className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-border p-3">
                  <Link href={`/dashboard/perfil/${match.id}`} className="min-w-0 flex-1 hover:underline">
                    <span className="flex items-center gap-1.5">
                      <span className="truncate font-semibold">{match.alias}</span>
                      <span role="img" aria-label={role === 'seeker' ? 'Voluntario' : 'Busca apoyo'} className="shrink-0 text-sm">
                        {role === 'seeker' ? '💛' : '🤝'}
                      </span>
                    </span>
                    {resumen && <span className="block truncate text-xs text-muted-foreground">{resumen}</span>}
                    {match.bio && <span className="mt-0.5 block truncate text-xs text-muted-foreground/80">{match.bio}</span>}
                  </Link>
                  {/* Los dos lados pueden abrir la conversación; la acepta la otra persona. */}
                  <ContactButton
                    otraId={match.id}
                    alreadySent={!!connectedTo[match.id]}
                    connectionId={connectedTo[match.id]}
                    etiqueta={role === 'seeker' ? 'Contactar' : 'Escribir'}
                    compacto
                  />
                </li>
              )
            })}
          </ul>
          {filtered.length > visibleCount && (
            <button
              onClick={() => setVisibleCount((n) => n + PAGINA)}
              className="mt-4 w-full rounded-lg border border-border py-2.5 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              Ver más ({filtered.length - visibleCount} restantes)
            </button>
          )}
        </>
      ) : (
        <EstadoVacio icono={query || activeHashtag ? '🔍' : '👥'}>
          <p>
            {query || activeHashtag
              ? 'Sin resultados con esos filtros.'
              : 'Todavía no hay personas disponibles.'}
          </p>
          {!query && !activeHashtag && (
            <p>La comunidad está creciendo, vuelve pronto.</p>
          )}
          {(query || activeHashtag) && (
            <button
              onClick={() => {
                setQuery('')
                setActiveHashtag(null)
              }}
              className="mt-4 rounded-lg border border-border px-3 py-1.5 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              Quitar los filtros
            </button>
          )}
        </EstadoVacio>
      )}
    </div>
  )
}
