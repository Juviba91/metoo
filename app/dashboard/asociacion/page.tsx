import Link from 'next/link'
import { redirect } from 'next/navigation'
import type { Metadata } from 'next'
import { BarChart3, BellRing, CalendarDays, Eye, HeartHandshake, Megaphone, MessageCircle, Newspaper, Plus, Users } from 'lucide-react'
import { createClient, getUser } from '@/lib/supabase/server'
import { Pagina, CabeceraPagina, TituloSeccion } from '@/components/pagina'
import { MarcoApp } from '@/components/marco-app'
import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import type { EstadoAsociacion } from '@/lib/asociaciones'
import { BotonParaWeb } from './panel'
import { TarjetaEncuentro } from '@/components/tarjeta-encuentro'
import { asociacionPublica } from '@/lib/asociaciones-publicas'
import { qrSvg } from '@/lib/qr'
import { URL_SITIO } from '@/lib/sitio'
import type { EncuentroFila } from '@/types/database'
import { Aviso } from '@/components/ui/aviso'
import { demandaEnTemas, textoPersonas } from '@/lib/demanda'
import { ultimosDias, type CifrasFicha } from '@/lib/cifras-ficha'
import { TablaCifrasFicha } from '@/components/cifras-ficha'
import { pasosFicha } from '@/lib/ficha-completa'
import { FichaCompleta } from '@/components/ficha-completa'
import { AvisosMovil } from '@/components/avisos-movil'

export const metadata: Metadata = { title: 'Tu asociación' }

/**
 * El panel de la cuenta de una asociación: cómo va el alta, los grupos, los
 * encuentros, el informe y la difusión. Es su Inicio (el de las personas la manda
 * aquí). La ficha pública se edita en su Perfil, no aquí.
 */
export default async function AsociacionPage() {
  const user = await getUser()
  if (!user) redirect('/auth/login')

  const supabase = await createClient()
  const mes = ultimosDias(30)
  const [{ data: org }, { count: grupos }, { data: encuentros }, { data: temasOrg }, { data: actividad }, { data: mensajes }, { data: cifrasData }, { count: publicaciones }] = await Promise.all([
    supabase
      .from('organizaciones')
      .select('nombre, nombre_legal, cif, slug, estado, logo_url, descripcion, provincia, url_colabora')
      .eq('profile_id', user.id)
      .maybeSingle(),
    supabase.from('grupos').select('id', { count: 'exact', head: true }).eq('organizacion_id', user.id).is('archivado_en', null),
    supabase.rpc('encuentros_visibles'),
    supabase.from('organizacion_temas').select('hashtag_id').eq('organizacion_id', user.id),
    // Para una asociación, `personas` son las que buscan apoyo en cada tema
    // (las del lado contrario al suyo): solo la cifra, nunca quiénes.
    supabase.rpc('temas_con_actividad'),
    // Las personas que han escrito a la asociación (siempre las abre la persona).
    supabase
      .from('connections')
      .select('id, status, seeker:seeker_id(alias, deleted_at)')
      .eq('volunteer_id', user.id)
      .neq('status', 'rejected')
      .order('created_at', { ascending: false })
      .limit(5),
    supabase.rpc('cifras_ficha', { p_desde: mes.desde, p_hasta: mes.hasta }),
    supabase.from('posts').select('id', { count: 'exact', head: true }).eq('author_id', user.id),
  ])
  const cifras = cifrasData as unknown as CifrasFicha | null

  if (!org) redirect('/dashboard')
  const estado = org.estado as EstadoAsociacion
  const aprobada = estado === 'aprobada'
  const demanda = demandaEnTemas(
    (actividad ?? []) as { id: string; label: string; personas: number }[],
    ((temasOrg ?? []) as { hashtag_id: string }[]).map((t) => t.hashtag_id),
  )
  const suyos = ((encuentros ?? []) as EncuentroFila[]).filter((e) => e.organizacion_id === user.id && !e.cancelado)

  // Lo de la ficha pública solo existe aprobada: recursos, QR y botón para la web.
  const publica = aprobada && org.slug ? await asociacionPublica(org.slug) : null
  const urlFicha = org.slug ? `${URL_SITIO}/asociaciones/${org.slug}` : ''
  const qr = publica ? await qrSvg(`${urlFicha}?utm_source=qr&utm_medium=panel`) : ''
  const botonWeb = `<a href="${urlFicha}?utm_source=web" target="_blank" rel="noopener" style="display:inline-block;padding:12px 20px;border-radius:10px;background:#a85a34;color:#fff;font-family:sans-serif;font-weight:600;text-decoration:none">Habla con nosotros en metoo</a>`

  return (
    <MarcoApp>
      <Pagina ancho="normal">
        <CabeceraPagina titulo={org.nombre} siempreVisible>
          {org.nombre_legal} · CIF {org.cif ?? '—'}
        </CabeceraPagina>

        <Estado estado={estado} />

        {aprobada && (
          <FichaCompleta
            pasos={pasosFicha({
              logo: Boolean(org.logo_url),
              descripcion: Boolean(org.descripcion),
              provincia: Boolean(org.provincia),
              colabora: Boolean(org.url_colabora),
              publicaciones: publicaciones ?? 0,
              grupos: grupos ?? 0,
              encuentros: suyos.length,
            })}
          />
        )}

        {aprobada && (
          <section>
            <TituloSeccion
              descripcion="Personas que os han escrito desde vuestra ficha. Os ven con el nombre de la asociación; vosotros a ellas, con su alias. Al contestar se abre la conversación."
              accion={
                <Link href="/dashboard/chats" prefetch className="text-sm text-muted-foreground underline hover:text-foreground">
                  Ver todos
                </Link>
              }
            >
              <MessageCircle /> Mensajes
            </TituloSeccion>
            {(mensajes ?? []).length === 0 ? (
              <p className="text-sm text-muted-foreground">Todavía no os ha escrito nadie.</p>
            ) : (
              <ul className="divide-y divide-border rounded-xl border border-border">
                {((mensajes ?? []) as unknown as { id: string; status: string; seeker: { alias: string; deleted_at: string | null } | null }[]).map((m) => (
                  <li key={m.id}>
                    <Link href={`/dashboard/chat/${m.id}`} className="flex items-center justify-between gap-3 px-4 py-3 text-sm hover:bg-muted/40">
                      <span className="font-medium">{m.seeker?.deleted_at ? 'Cuenta eliminada' : (m.seeker?.alias ?? 'Alguien')}</span>
                      <span className={m.status === 'pending' ? 'font-medium text-primary' : 'text-muted-foreground'}>
                        {m.status === 'pending' ? 'Sin contestar' : 'Abierta'}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        {/* Que el mensaje de alguien que lo está pasando mal no espere a que
            abran el correo. Si ya están activos, lo dice y no molesta. */}
        {aprobada && (
          <section>
            <TituloSeccion descripcion="Os avisamos al momento cuando alguien os escribe o contesta.">
              <BellRing /> Avisos en el móvil
            </TituloSeccion>
            <AvisosMovil />
          </section>
        )}

        {aprobada && cifras && (
          <section>
            <TituloSeccion descripcion="Últimos 30 días. Solo cifras: no se guarda quién visita ni desde dónde.">
              <Eye /> Vuestra ficha
            </TituloSeccion>
            <TablaCifrasFicha cifras={cifras} />
          </section>
        )}

        {aprobada && (
          <section>
            <TituloSeccion descripcion="Lo que publicáis sale en el Feed de toda la comunidad, con vuestro logo, y a quien os sigue le llega un aviso al móvil.">
              <Newspaper /> Publicaciones
            </TituloSeccion>
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border p-4 text-sm">
              <p className="flex-1">
                {publica?.seguidores
                  ? `${publica.seguidores} ${publica.seguidores === 1 ? 'persona os sigue' : 'personas os siguen'}.`
                  : 'Todavía no os sigue nadie.'}
              </p>
              <Link href="/feed" className={cn(buttonVariants({ size: 'sm' }))}>
                Escribir una publicación
              </Link>
            </div>
          </section>
        )}

        {aprobada && demanda.length > 0 && (
          <section>
            <TituloSeccion descripcion="Cuánta gente busca apoyo en cada uno de vuestros temas, para decidir dónde crear un grupo. Solo cifras: no se ve quién es.">
              <HeartHandshake /> Gente en vuestros temas
            </TituloSeccion>
            <ul className="divide-y divide-border rounded-xl border border-border">
              {demanda.map((d) => (
                <li key={d.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                  <span className="font-medium">#{d.tema}</span>
                  <span className="text-muted-foreground">{textoPersonas(d.personas)} buscan apoyo</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {aprobada && (
          <section>
            <TituloSeccion
              accion={
                <Link href="/dashboard/grupos" prefetch className="text-sm text-muted-foreground underline hover:text-foreground">
                  Ver grupos
                </Link>
              }
            >
              <Users /> Grupos
            </TituloSeccion>
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border p-4 text-sm">
              <p className="flex-1">
                {grupos ? `${grupos} ${grupos === 1 ? 'grupo abierto' : 'grupos abiertos'}.` : 'Todavía no habéis creado ningún grupo.'}
              </p>
              <Link href="/dashboard/grupos/nuevo" className={cn(buttonVariants({ size: 'sm' }))}>
                Crear un grupo
              </Link>
            </div>
          </section>
        )}

        {aprobada && (
          <section>
            <TituloSeccion
              accion={
                <Link href="/dashboard/encuentros/nuevo" className="inline-flex items-center gap-1 text-sm text-muted-foreground underline hover:text-foreground">
                  <Plus className="size-4" /> Convocar
                </Link>
              }
              descripcion="Charlas o sesiones con fecha y plazas, abiertas o solo para un grupo."
            >
              <CalendarDays /> Encuentros
            </TituloSeccion>
            {suyos.length === 0 ? (
              <p className="text-sm text-muted-foreground">No tenéis encuentros convocados.</p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {suyos.map((e) => (
                  <TarjetaEncuentro key={e.id} encuentro={e} conAsociacion />
                ))}
              </div>
            )}
          </section>
        )}

        {aprobada && (
          <section>
            <TituloSeccion descripcion="Cifras de vuestros grupos y encuentros, por meses, para la memoria anual o una subvención. Se puede guardar en PDF.">
              <BarChart3 /> Informe de actividad
            </TituloSeccion>
            <Link href="/dashboard/asociacion/informe" className={cn(buttonVariants({ size: 'sm', variant: 'outline' }))}>
              Ver el informe
            </Link>
          </section>
        )}

        {publica && (
          <section>
            <TituloSeccion descripcion="Para que os encuentre quien lo necesita: en la sede, en el hospital, en vuestra web.">
              <Megaphone /> Difusión
            </TituloSeccion>
            <div className="grid gap-4 rounded-xl border border-border p-4 sm:grid-cols-[auto_1fr]">
              <div className="mx-auto size-36 sm:mx-0" dangerouslySetInnerHTML={{ __html: qr }} aria-label="Código QR de vuestra ficha" role="img" />
              <div className="space-y-3 text-sm">
                <p>
                  El QR lleva a vuestra ficha. Imprimid el{' '}
                  <Link href={`/asociaciones/${org.slug}/cartel`} target="_blank" className="underline">
                    cartel A4
                  </Link>{' '}
                  o hacedle una captura para un folleto.
                </p>
                <p>
                  Para Instagram o el estado de WhatsApp:{' '}
                  <a href={`/asociaciones/${org.slug}/story`} download={`metoo-${org.slug}-story.png`} className="underline">
                    descargar la imagen para stories
                  </a>{' '}
                  (vertical, con vuestro logo y el QR).
                </p>
                <div>
                  <p className="mb-1.5 font-medium">Botón para vuestra web</p>
                  <BotonParaWeb html={botonWeb} />
                </div>
              </div>
            </div>
          </section>
        )}

      </Pagina>
    </MarcoApp>
  )
}

function Estado({ estado }: { estado: EstadoAsociacion }) {
  if (estado === 'aprobada') return null
  const textos: Record<Exclude<EstadoAsociacion, 'aprobada'>, { titulo: string; texto: string }> = {
    pendiente: {
      titulo: 'Estamos revisando el alta',
      texto:
        'Comprobamos los datos a mano, normalmente en uno o dos días. Os escribimos a este correo en cuanto esté. Mientras tanto podéis ir completando la ficha desde vuestro Perfil.',
    },
    rechazada: {
      titulo: 'El alta no está aprobada',
      texto: 'No hemos podido aprobar esta asociación. Si crees que es un error, escríbenos y lo vemos.',
    },
    baja: { titulo: 'Esta asociación está de baja', texto: 'Ya no tiene ficha ni grupos en metoo.' },
  }
  const t = textos[estado]
  return (
    <Aviso role="status" titulo={t.titulo}>
      <p>{t.texto}</p>
    </Aviso>
  )
}
