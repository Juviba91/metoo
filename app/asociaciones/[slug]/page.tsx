import Link from 'next/link'
import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { BadgeCheck, CalendarDays, Clock, Globe, HandHeart, Info, LifeBuoy, Mail, Newspaper, Pin, Users } from 'lucide-react'
import { createClient, getUser } from '@/lib/supabase/server'
import { ContactButton } from '@/components/contact-button'
import { miAsociacion } from '@/lib/asociaciones-servidor'
import { MarcoPublico } from '@/components/marco-publico'
import { Pagina, TituloSeccion, Volver } from '@/components/pagina'
import { LogoAsociacion } from '@/components/logo-asociacion'
import { BotonSeguir } from '@/components/boton-seguir'
import { MODALIDADES } from '@/lib/provincias'
import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { cuandoEs, fecha } from '@/lib/fechas'
import { MODALIDAD, textoPlazas } from '@/lib/encuentros'
import { URL_SITIO } from '@/lib/sitio'
import { recursoLegible, textoRespuesta, webLegible } from '@/lib/asociaciones'
import { BotonCompartir } from '@/components/boton-compartir'
import { ContarVisita } from '@/components/contar-visita'
import { TextoConEnlaces } from '@/components/texto-con-enlaces'
import { asociacionPublica } from '@/lib/asociaciones-publicas'
import { rutaSeo } from '@/lib/asociaciones-seo'

type Props = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const a = await asociacionPublica((await params).slug)
  if (!a) return { title: 'Asociación' }
  const temas = a.temas.map((t) => t.label).join(', ')
  return {
    title: a.nombre,
    description: a.descripcion ?? `${a.nombre} acompaña en metoo${temas ? `: ${temas}` : ''}.`,
    alternates: { canonical: `/asociaciones/${a.slug}` },
    openGraph: { title: `${a.nombre} en metoo`, type: 'profile' },
  }
}

/**
 * La ficha pública de una asociación aprobada: quiénes son, con qué datos
 * (nombre legal y CIF, que los revisamos), cómo contactar y sus grupos
 * abiertos. De los grupos, el nombre y cuánta gente hay: nada de quién.
 */
export default async function FichaAsociacionPage({ params }: Props) {
  const [a, user] = await Promise.all([params.then((p) => asociacionPublica(p.slug)), getUser()])
  if (!a) notFound()

  // Escribir y seguir: cualquiera con sesión que no sea una asociación. La
  // conversación la abre siempre la persona; la asociación la responde.
  let esAsociacion = false
  let contacto: { orgId: string; conexionId?: string } | null = null
  let siguiendo = false
  let publicaciones: { id: string; content: string; created_at: string | null; imagen_url: string | null }[] = []
  if (user) {
    const supabase = await createClient()
    // Independientes: a la vez, no una tras otra.
    const [mia, { data: org }] = await Promise.all([
      miAsociacion(user.id),
      supabase.from('organizaciones').select('profile_id').eq('slug', a.slug).eq('estado', 'aprobada').maybeSingle(),
    ])
    esAsociacion = Boolean(mia)
    if (org) {
      const [{ data: conexion }, { data: sigue }, { data: posts }] = await Promise.all([
        supabase.from('connections').select('id, status').eq('seeker_id', user.id).eq('volunteer_id', org.profile_id).maybeSingle(),
        supabase.from('asociacion_seguidores').select('profile_id').eq('organizacion_id', org.profile_id).eq('profile_id', user.id).maybeSingle(),
        // Lo que ha publicado en el Feed: como el Feed, solo con sesión.
        supabase.from('posts').select('id, content, created_at, imagen_url').eq('author_id', org.profile_id).order('created_at', { ascending: false }).limit(4),
      ])
      siguiendo = Boolean(sigue)
      // La fijada ya sale arriba: no se repite.
      publicaciones = (posts ?? []).filter((p) => p.id !== a.fijada?.id).slice(0, 3)
      if (!esAsociacion && org.profile_id !== user.id) {
        contacto = {
          orgId: org.profile_id,
          conexionId: conexion && conexion.status !== 'rejected' ? conexion.id : undefined,
        }
      }
    }
  }

  // Para Google: qué entidad es. `<` escapado para que el JSON no cierre la etiqueta.
  const datos = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'NGO',
    name: a.nombre,
    legalName: a.nombre_legal ?? undefined,
    taxID: a.cif ?? undefined,
    url: a.web ?? `${URL_SITIO}/asociaciones/${a.slug}`,
    email: a.email_contacto ?? undefined,
    description: a.descripcion ?? undefined,
  }).replace(/</g, '\\u003c')

  return (
    <MarcoPublico>
      <Pagina ancho="normal">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: datos }} />
        <ContarVisita slug={a.slug} />
        <Volver href="/asociaciones">Asociaciones</Volver>

        {/* La tarjeta de la entidad: portada, logo, quién es y qué hacer. */}
        <section className="overflow-hidden rounded-2xl border border-border">
          <div aria-hidden className="h-24 bg-gradient-to-r from-primary/70 via-primary/40 to-amber-200/60 sm:h-32" />
          <div className="px-4 pb-5 sm:px-6">
            <LogoAsociacion nombre={a.nombre} url={a.logo_url} tamano={84} className="-mt-11 border-4 border-background" />
            <h1 className="mt-3 text-2xl font-bold leading-tight">{a.nombre}</h1>
            <p className="mt-0.5 text-sm text-muted-foreground">
              {['Asociación', a.provincia, a.modalidad ? MODALIDADES[a.modalidad] : null].filter(Boolean).join(' · ')}
            </p>
            <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
              <BadgeCheck className="size-3.5" /> Revisada por metoo
              {a.seguidores > 0 && ` · ${a.seguidores} ${a.seguidores === 1 ? 'seguidor' : 'seguidores'}`}
            </p>
            {a.temas.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {/* Cada tema lleva a las demás asociaciones de ese tema (y, para
                    Google, enlaza las páginas por tema). */}
                {a.temas.map((t) => (
                  <Link
                    key={t.slug}
                    href={rutaSeo({ tema: t.slug })}
                    className="rounded-full border border-border px-2.5 py-0.5 text-xs text-muted-foreground hover:bg-muted"
                  >
                    #{t.label}
                  </Link>
                ))}
              </div>
            )}

            {/* Seguir, escribir, su web, colaborar y compartir. Una asociación
                no se sigue ni se escribe a sí misma; compartir, sí. */}
            {(() => {
              const botones = [
                !esAsociacion && (
                  <BotonSeguir key="seguir" slug={a.slug} siguiendo={siguiendo} conSesion={Boolean(user)} />
                ),
                !esAsociacion &&
                  (contacto ? (
                    <ContactButton
                      key="escribir"
                      otraId={contacto.orgId}
                      alreadySent={Boolean(contacto.conexionId)}
                      connectionId={contacto.conexionId}
                      etiqueta="Escribir"
                      variante="outline"
                    />
                  ) : (
                    <Link
                      key="escribir"
                      href={`/auth/login?next=/asociaciones/${a.slug}`}
                      className={cn(buttonVariants({ size: 'sm', variant: 'outline' }), 'w-full')}
                    >
                      Escribir
                    </Link>
                  )),
                a.url_colabora && (
                  <a
                    key="colabora"
                    href={`/asociaciones/${a.slug}/ir?a=colabora`}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    className={cn(buttonVariants({ size: 'sm', variant: 'outline' }), 'w-full gap-1.5')}
                  >
                    <HandHeart className="size-4" /> Colabora
                  </a>
                ),
                a.web && (
                  <a
                    key="web"
                    href={`/asociaciones/${a.slug}/ir?a=web`}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    className={cn(buttonVariants({ size: 'sm', variant: 'outline' }), 'w-full gap-1.5')}
                  >
                    <Globe className="size-4" /> Visitar web
                  </a>
                ),
                <BotonCompartir
                  key="compartir"
                  url={`${URL_SITIO}/asociaciones/${a.slug}`}
                  titulo={`${a.nombre} en metoo`}
                  texto={`${a.nombre} acompaña en metoo`}
                  className="w-full"
                />,
              ].filter(Boolean)
              return (
                <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {botones.map((b, i) => (
                    <div key={i} className={i === botones.length - 1 && botones.length % 2 === 1 ? 'col-span-2 sm:col-span-1' : undefined}>
                      {b}
                    </div>
                  ))}
                </div>
              )
            })()}
            {!esAsociacion && (
              <div className="mt-2 space-y-1 text-xs text-muted-foreground">
                {textoRespuesta(a) && (
                  <p className="flex items-center gap-1">
                    <Clock className="size-3.5" /> {textoRespuesta(a)}.
                  </p>
                )}
                <p>Le escribes con tu alias, sin dar tu nombre ni tu correo.</p>
              </div>
            )}
          </div>
        </section>

        {a.busca_voluntarios && (
          <p className="flex items-start gap-2 rounded-xl border border-primary/30 bg-primary/5 p-4 text-sm">
            <HandHeart className="mt-0.5 size-4 shrink-0 text-primary" />
            <span>
              <strong>Buscan voluntarios.</strong> Si viviste algo de esto y quieres acompañar,{' '}
              {a.url_colabora ? (
                <a href={`/asociaciones/${a.slug}/ir?a=colabora`} target="_blank" rel="noopener noreferrer nofollow" className="underline">
                  mira cómo colaborar
                </a>
              ) : (
                'escríbeles'
              )}
              .
            </span>
          </p>
        )}

        {a.fijada && (
          <section>
            <TituloSeccion>
              <Pin /> Destacado
            </TituloSeccion>
            <Publicacion p={a.fijada} />
          </section>
        )}

        <section>
          <TituloSeccion>
            <Info /> Acerca de
          </TituloSeccion>
          <div className="space-y-3 rounded-xl border border-border p-4">
            {a.descripcion && <p className="whitespace-pre-line leading-relaxed">{a.descripcion}</p>}
            <ul className="space-y-2 text-sm">
              {a.web && (
                <li className="flex items-center gap-2">
                  <Globe className="size-4 text-muted-foreground" />
                  <a href={a.web} target="_blank" rel="noopener noreferrer" className="underline">
                    {webLegible(a.web)}
                  </a>
                </li>
              )}
              {a.email_contacto && (
                <li className="flex items-center gap-2">
                  <Mail className="size-4 text-muted-foreground" />
                  <a href={`mailto:${a.email_contacto}`} className="underline">
                    {a.email_contacto}
                  </a>
                </li>
              )}
              <li className="flex items-start gap-2 text-muted-foreground">
                <BadgeCheck className="mt-0.5 size-4 shrink-0" />
                <span>
                  {a.nombre_legal}
                  {a.cif && ` · CIF ${a.cif}`}. Datos revisados por metoo
                  {a.verificada_en ? ` el ${fecha(a.verificada_en)}` : ''}.
                </span>
              </li>
            </ul>
          </div>
        </section>

        {publicaciones.length > 0 && (
          <section>
            <TituloSeccion
              accion={
                <Link href="/feed?siguiendo=1" className="text-sm text-muted-foreground underline hover:text-foreground">
                  Ver en el Feed
                </Link>
              }
            >
              <Newspaper /> Publicaciones
            </TituloSeccion>
            <ul className="space-y-3">
              {publicaciones.map((p) => (
                <li key={p.id}>
                  <Publicacion p={p} />
                </li>
              ))}
            </ul>
          </section>
        )}

        <section>
          <TituloSeccion descripcion="Cada grupo lo lleva la propia asociación. Dentro se habla entre todos, con tu alias y sin dar tu nombre.">
            <Users /> Grupos abiertos
          </TituloSeccion>
          {a.grupos.length === 0 ? (
            <p className="text-sm text-muted-foreground">Ahora mismo no tiene grupos abiertos.</p>
          ) : (
            <ul className="space-y-3">
              {a.grupos.map((g) => (
                <li key={g.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border p-4">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{g.nombre}</p>
                    <p className="text-xs text-muted-foreground">
                      #{g.tema} · {g.miembros} {g.miembros === 1 ? 'persona' : 'personas'}
                    </p>
                    {g.descripcion && <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{g.descripcion}</p>}
                  </div>
                  <Link
                    href={user ? `/dashboard/grupos/${g.id}` : `/auth/login?next=/dashboard/grupos/${g.id}`}
                    className={cn(buttonVariants({ size: 'sm', variant: 'outline' }))}
                  >
                    {user ? 'Ver el grupo' : 'Entrar para unirte'}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        {a.encuentros.length > 0 && (
          <section>
            <TituloSeccion descripcion="La dirección o el enlace se ve al apuntarte.">
              <CalendarDays /> Próximos encuentros
            </TituloSeccion>
            <ul className="space-y-3">
              {a.encuentros.map((e) => (
                <li key={e.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border p-4">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{e.titulo}</p>
                    <p className="text-xs text-muted-foreground">
                      {cuandoEs(e.empieza_en)} · {MODALIDAD[e.modalidad]} · {textoPlazas(e.plazas, e.apuntados)}
                    </p>
                  </div>
                  <Link
                    href={user ? `/dashboard/encuentros/${e.id}` : `/auth/login?next=/dashboard/encuentros/${e.id}`}
                    className={cn(buttonVariants({ size: 'sm', variant: 'outline' }))}
                  >
                    {user ? 'Ver' : 'Entrar para apuntarte'}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        {a.recursos.length > 0 && (
          <section>
            <TituloSeccion>
              <LifeBuoy /> Recursos
            </TituloSeccion>
            <ul className="space-y-2 text-sm">
              {a.recursos.map((r) => (
                <li key={r.url}>
                  <a
                    href={r.url}
                    {...(r.url.startsWith('tel:') ? {} : { target: '_blank', rel: 'noopener noreferrer' })}
                    className="underline"
                  >
                    {r.titulo}
                  </a>{' '}
                  <span className="text-muted-foreground">· {recursoLegible(r.url)}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        <p className="text-xs leading-relaxed text-muted-foreground">
          Las asociaciones no son servicios de urgencia. Si estás en peligro, llama al 112.
        </p>
      </Pagina>
    </MarcoPublico>
  )
}

/** Una publicación de la asociación: fecha, texto con enlaces y su imagen. */
function Publicacion({ p }: { p: { content: string; created_at: string | null; imagen_url: string | null } }) {
  return (
    <div className="overflow-hidden rounded-xl border border-border">
      <div className="p-4">
        {p.created_at && <p className="mb-1 text-xs text-muted-foreground">{fecha(p.created_at)}</p>}
        <p className="whitespace-pre-line break-words text-sm leading-relaxed">
          <TextoConEnlaces texto={p.content} />
        </p>
      </div>
      {p.imagen_url && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={p.imagen_url} alt="" loading="lazy" className="max-h-96 w-full border-t border-border object-cover" />
      )}
    </div>
  )
}
