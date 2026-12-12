'use client'

import { useState } from 'react'
import { opcionesDeHashtag } from '@/lib/temas'
import { HeartHandshake, MapPin, Search } from 'lucide-react'
import { ContactButton } from '@/components/contact-button'
import { modeLabels, stageLabel } from '@/lib/profile-fields'
import Link from 'next/link'
import { EstadoVacio } from '@/components/estado-vacio'
import { TituloSeccion } from '@/components/pagina'
import { InsigniaAsociacion } from '@/components/insignia-asociacion'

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
  profile_hashtags: { hashtags: Hashtag }[]
}

export function DashboardMatches({
  matches,
  role,
  connectedTo,
  allHashtags = [],
  initialHashtag = null,
  insignias = {},
}: {
  matches: Match[]
  role: 'seeker' | 'volunteer'
  connectedTo: Record<string, string>
  allHashtags?: Hashtag[]
  /** Filtro con el que se llega desde /temas, por la URL. */
  initialHashtag?: string | null
  /** «Equipo de …», solo de quien ha decidido enseñarla. */
  insignias?: Record<string, { nombre: string; slug: string | null }>
}) {
  // Las tarjetas muestran a gente del rol contrario al mío, y las etiquetas
  // de estos campos cambian según el rol de quien las escribió.
  const otherRole = role === 'seeker' ? 'volunteer' : 'seeker'

  const [query, setQuery] = useState('')
  const [activeHashtag, setActiveHashtag] = useState<string | null>(initialHashtag)
  const [visibleCount, setVisibleCount] = useState(12)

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
    setVisibleCount(12)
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
        <div className="mb-6 rounded-xl border border-border/40 bg-muted/20 p-4">
          <p className="mb-3 text-sm font-semibold">Buscar por hashtag</p>
          <div className="flex flex-wrap gap-2">
            {hashtagOptions.map((h) => (
              <button
                key={h.slug}
                onClick={() => setActiveHashtag(activeHashtag === h.slug ? null : h.slug)}
                className={`flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs transition-colors ${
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
      <div className="relative mb-5">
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
          <div className="grid gap-4 sm:grid-cols-2">
            {visible.map((match) => {
              const tags = (match.profile_hashtags ?? [])
                .map((ph) => ph.hashtags)
                .filter(Boolean)
                .slice(0, 4)
              // La etapa y «cómo acompaña» se escribieron con el vocabulario del
              // papel con el que se registró. Si esta persona sale aquí por un
              // tema del otro lado, esos campos hablan de otra cosa: no se enseñan.
              const mismoLado = match.role === otherRole
              const modes = mismoLado ? modeLabels(otherRole, match.support_modes) : []
              return (
                <div key={match.id} className="flex flex-col rounded-xl border border-border p-5">
                  <div className="mb-2 flex items-start justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <Link
                          href={`/dashboard/perfil/${match.id}`}
                          className="font-semibold hover:underline"
                        >
                          {match.alias}
                        </Link>
                        <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                          role === 'seeker'
                            ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300'
                            : 'bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300'
                        }`}>
                          {role === 'seeker' ? '💛 Voluntario' : '🤝 Busca apoyo'}
                        </span>
                      </div>
                      {insignias[match.id] && <InsigniaAsociacion insignia={insignias[match.id]} />}
                      {match.city && (
                        <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
                          <MapPin className="size-3" /> {match.city}
                        </p>
                      )}
                      {mismoLado && stageLabel(otherRole, match.stage) && (
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          🕰️ {stageLabel(otherRole, match.stage)}
                        </p>
                      )}
                    </div>
                  </div>

                  {tags.length > 0 && (
                    <div className="mb-3 flex flex-wrap gap-1.5">
                      {tags.map((tag) => (
                        <button
                          key={tag.slug}
                          onClick={() => setActiveHashtag(tag.slug === activeHashtag ? null : tag.slug)}
                          className={`rounded-full border px-2 py-0.5 text-xs transition-colors ${
                            activeHashtag === tag.slug
                              ? 'border-primary bg-primary/10 text-primary'
                              : 'border-border text-muted-foreground hover:border-primary hover:text-primary'
                          }`}
                        >
                          #{tag.label}
                        </button>
                      ))}
                    </div>
                  )}

                  {modes.length > 0 && (
                    <div className="mb-3 flex flex-wrap gap-1.5">
                      {modes.map((label) => (
                        <span
                          key={label}
                          className="rounded-md bg-muted px-2 py-0.5 text-xs text-muted-foreground"
                        >
                          {label}
                        </span>
                      ))}
                    </div>
                  )}

                  {match.bio && (
                    <p className="mb-4 line-clamp-3 flex-1 text-sm leading-relaxed text-muted-foreground">
                      {match.bio}
                    </p>
                  )}

                  <div className="mt-auto flex flex-col gap-2">
                    {role === 'seeker' ? (
                      <ContactButton
                        volunteerId={match.id}
                        alreadySent={!!connectedTo[match.id]}
                        connectionId={connectedTo[match.id]}
                      />
                    ) : connectedTo[match.id] ? (
                      <Link
                        href={`/dashboard/chat/${connectedTo[match.id]}`}
                        className="flex w-full items-center justify-center rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-80"
                      >
                        Ver conversación →
                      </Link>
                    ) : (
                      <div className="space-y-1">
                        <div className="flex w-full items-center justify-center rounded-lg border border-border py-2 text-sm text-muted-foreground">
                          Esperando contacto
                        </div>
                        <p className="text-center text-xs text-muted-foreground/70">
                          Esta persona aún no te ha escrito. Las personas que buscan apoyo inician el contacto.
                        </p>
                      </div>
                    )}
                    <Link
                      href={`/dashboard/perfil/${match.id}`}
                      className="text-center text-xs text-muted-foreground hover:text-foreground hover:underline"
                    >
                      Ver perfil →
                    </Link>
                  </div>
                </div>
              )
            })}
          </div>
          {filtered.length > visibleCount && (
            <button
              onClick={() => setVisibleCount((n) => n + 12)}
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
