import Link from 'next/link'
import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { BadgeCheck, CalendarDays, Globe, LifeBuoy, Mail, Users } from 'lucide-react'
import { createClient, getUser } from '@/lib/supabase/server'
import { ContactButton } from '@/components/contact-button'
import { miAsociacion } from '@/lib/asociaciones-servidor'
import { MarcoPublico } from '@/components/marco-publico'
import { Pagina, CabeceraPagina, TituloSeccion, Volver } from '@/components/pagina'
import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { cuandoEs, fecha } from '@/lib/fechas'
import { MODALIDAD, textoPlazas } from '@/lib/encuentros'
import { URL_SITIO } from '@/lib/sitio'
import { recursoLegible, webLegible } from '@/lib/asociaciones'
import { asociacionPublica } from '@/lib/asociaciones-publicas'

type Props = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const a = await asociacionPublica((await params).slug)
  if (!a) return { title: 'Asociación' }
  const temas = a.temas.map((t) => t.label).join(', ')
  return {
    title: a.nombre,
    description: a.descripcion ?? `${a.nombre} acompaña en metoo${temas ? `: ${temas}` : ''}.`,
    alternates: { canonical: `/asociaciones/${a.slug}` },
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

  // Escribirle: cualquiera con sesión que no sea otra asociación. La conversación
  // la abre siempre la persona; la asociación la responde desde Chats o su panel.
  let contacto: { orgId: string; conexionId?: string } | null = null
  if (user && !(await miAsociacion(user.id))) {
    const supabase = await createClient()
    const { data: org } = await supabase
      .from('organizaciones')
      .select('profile_id')
      .eq('slug', a.slug)
      .eq('estado', 'aprobada')
      .maybeSingle()
    if (org && org.profile_id !== user.id) {
      const { data: conexion } = await supabase
        .from('connections')
        .select('id, status')
        .eq('seeker_id', user.id)
        .eq('volunteer_id', org.profile_id)
        .maybeSingle()
      contacto = {
        orgId: org.profile_id,
        conexionId: conexion && conexion.status !== 'rejected' ? conexion.id : undefined,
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
        <Volver href="/asociaciones">Asociaciones</Volver>

        <CabeceraPagina titulo={a.nombre} siempreVisible>
          {a.temas.map((t) => `#${t.label}`).join(' · ')}
        </CabeceraPagina>

        {a.descripcion && <p className="whitespace-pre-line leading-relaxed">{a.descripcion}</p>}

        {/* Escribir a la asociación desde metoo, con tu alias: sin dar tu correo. */}
        <div className="max-w-xs">
          {contacto ? (
            <ContactButton
              otraId={contacto.orgId}
              alreadySent={Boolean(contacto.conexionId)}
              connectionId={contacto.conexionId}
              etiqueta="Escribir a la asociación"
            />
          ) : !user ? (
            <Link
              href={`/auth/login?next=/asociaciones/${a.slug}`}
              className={cn(buttonVariants({ size: 'sm' }), 'w-full')}
            >
              Entra para escribirles
            </Link>
          ) : null}
          {(contacto || !user) && (
            <p className="mt-1.5 text-xs text-muted-foreground">Con tu alias, sin dar tu nombre ni tu correo.</p>
          )}
        </div>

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
