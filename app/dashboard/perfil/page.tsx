import { createClient, getUser } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeftRight, ExternalLink, HandHeart, HeartHandshake, Landmark, Link2, MessageSquareText, Pencil, UserRound } from 'lucide-react'
import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { ProfileCard } from '@/components/profile-card'
import { GuiasDePerfil } from '@/components/guias-de-perfil'
import { HowItWorks } from '@/components/how-it-works'
import { esDoble, ladoQueInvitar, ladosDe } from '@/lib/lados'
import type { Metadata } from 'next'
import { Pagina, TituloSeccion } from '@/components/pagina'
import { MarcoApp } from '@/components/marco-app'
import { precargarBarra } from '@/lib/barra'
import { miAsociacion } from '@/lib/asociaciones-servidor'
import { asociacionPublica } from '@/lib/asociaciones-publicas'
import { EditarFicha, EditarFichaExtra, EditarLogo, EditarRecursos, EditarRespuestas } from '@/app/dashboard/asociacion/panel'

export const metadata: Metadata = { title: 'Perfil' }

/**
 * Tu perfil, tal como lo ve quien te encuentra.
 *
 * Antes esta pestaña era directamente el formulario, y no había forma de ver
 * tu propia ficha: solo campos para rellenar. Ahora se ve la misma tarjeta que
 * ven los demás, y editar es una pantalla aparte.
 */
export default async function PerfilPage() {
  const supabase = await createClient()
  const user = await getUser()

  if (!user) redirect('/auth/login')
  precargarBarra()

  const { data: profile } = await supabase
      .from('profiles')
      .select('alias, city, bio, role, is_active, stage, support_modes, created_at, profile_hashtags(hashtag_id, role, hashtags(id, slug, label))')
      .eq('id', user.id)
      .single()

  if (!profile) redirect('/onboarding')

  const hashtags = ((profile.profile_hashtags ?? []) as any[])
    .filter((ph) => ph.hashtags)
    .map((ph) => ({ ...ph.hashtags, role: ph.role }))

  // La cuenta de una asociación no busca ni acompaña: lleva grupos. Su perfil es
  // su ficha, con sus temas, y no lleva nada de lo que es para personas (ofrecer
  // ayuda, pasar al otro lado, cómo acompañar).
  const org = await miAsociacion(user.id)
  if (org) {
    const [{ data: temasOrg }, { data: todosTemas }, { data: ficha }, publica, { data: respuestas }] = await Promise.all([
      supabase.from('organizacion_temas').select('hashtag_id, hashtags(id, label)').eq('organizacion_id', user.id),
      supabase.from('hashtags').select('id, label').order('label'),
      supabase.from('organizaciones').select('web, email_contacto, descripcion, logo_url, provincia, modalidad, busca_voluntarios, url_colabora, respuesta').eq('profile_id', user.id).maybeSingle(),
      org.estado === 'aprobada' && org.slug ? asociacionPublica(org.slug) : Promise.resolve(null),
      supabase.from('organizacion_respuestas').select('texto').eq('organizacion_id', user.id).order('orden'),
    ])
    const filasTemas = (temasOrg ?? []) as unknown as { hashtag_id: string; hashtags: { id: string; label: string } | null }[]
    const temas = filasTemas.map((t) => t.hashtags).filter((h): h is { id: string; label: string } => Boolean(h))
    const editable = org.estado === 'pendiente' || org.estado === 'aprobada'

    return (
      <MarcoApp burbuja>
        <Pagina abajo="burbuja">
          <section>
            <TituloSeccion descripcion="Así os ve la gente en metoo.">
              <Landmark /> Vuestra ficha
            </TituloSeccion>
            <ProfileCard
              perfil={{ ...profile, hashtags: temas }}
              etiqueta="🏛️ Asociación"
              mostrarEtapaYModos={false}
            >
              {org.estado === 'aprobada' && org.slug ? (
                <Link
                  href={`/asociaciones/${org.slug}`}
                  className={cn(buttonVariants({ variant: 'outline' }), 'w-full gap-2')}
                >
                  <ExternalLink className="size-4" /> Ver la ficha pública
                </Link>
              ) : (
                <p className="rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground">
                  Tendréis ficha pública en cuanto aprobemos el alta.
                </p>
              )}
            </ProfileCard>
          </section>

          {/* La ficha se edita aquí, en el perfil: el Inicio es para llevar el día
              a día (grupos, encuentros, informe). */}
          {editable && (
            <section>
              <TituloSeccion descripcion="Lo que se ve en vuestra página pública. El nombre y el CIF no se cambian desde aquí: escríbenos si hace falta.">
                <Pencil /> Editar la ficha
              </TituloSeccion>
              <div className="mb-4">
                <EditarLogo nombre={org.nombre} url={ficha?.logo_url ?? null} />
              </div>
              <EditarFicha
                temas={(todosTemas ?? []) as { id: string; label: string }[]}
                inicial={{
                  web: ficha?.web ?? '',
                  email: ficha?.email_contacto ?? '',
                  descripcion: ficha?.descripcion ?? '',
                  temas: filasTemas.map((t) => t.hashtag_id),
                  provincia: ficha?.provincia ?? '',
                  modalidad: ficha?.modalidad ?? '',
                }}
              />
            </section>
          )}

          {editable && (
            <section>
              <TituloSeccion descripcion="Pedir voluntarios, un botón para colaborar y cuánto tardáis en responder.">
                <HandHeart /> Voluntariado y colaboración
              </TituloSeccion>
              <EditarFichaExtra
                inicial={{
                  buscaVoluntarios: ficha?.busca_voluntarios ?? false,
                  urlColabora: ficha?.url_colabora ?? '',
                  respuesta: ficha?.respuesta ?? '',
                }}
              />
            </section>
          )}

          {editable && (
            <section>
              <TituloSeccion descripcion="Salen como sugerencias al contestar un mensaje. Solo las veis vosotros.">
                <MessageSquareText /> Respuestas guardadas
              </TituloSeccion>
              <EditarRespuestas inicial={(respuestas ?? []).map((r) => r.texto)} />
            </section>
          )}

          {publica && (
            <section>
              <TituloSeccion descripcion="Enlaces y teléfonos que salen en vuestra ficha: una guía, un teléfono de atención, un formulario.">
                <Link2 /> Recursos
              </TituloSeccion>
              <EditarRecursos inicial={publica.recursos.map((r) => ({ ...r, url: r.url.replace(/^tel:/, '') }))} />
            </section>
          )}

          <HowItWorks variante="asociacion" />
        </Pagina>
      </MarcoApp>
    )
  }

  const lados = ladosDe(profile.role, profile.profile_hashtags ?? [])
  const doble = esDoble(lados)
  const invitar = ladoQueInvitar(lados, profile.created_at)

  return (
    <MarcoApp burbuja>
      <Pagina abajo="burbuja">
        <section>
          <TituloSeccion
            descripcion={
              doble
                ? 'Así te ven los demás. A cada persona solo le salen los temas en los que os podéis ayudar.'
                : `Así te ve ${lados.acompana ? 'quien busca apoyo' : 'quien ofrece ayuda'}.`
            }
          >
            <UserRound /> Tu perfil
          </TituloSeccion>

          <ProfileCard
            perfil={{ ...profile, hashtags }}
            etiqueta={doble ? '💛 Acompañando · 🤝 Buscando apoyo' : undefined}
            marcarLado={doble}
          >
            {lados.acompana && !profile.is_active && (
              <p className="rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground">
                Ahora mismo no estás disponible: no apareces en las búsquedas y nadie puede escribirte.
              </p>
            )}
            <Link
              href="/dashboard/perfil/editar"
              className={cn(buttonVariants({ variant: 'outline' }), 'w-full gap-2')}
            >
              <Pencil className="size-4" /> Editar perfil
            </Link>
          </ProfileCard>
        </section>

        <GuiasDePerfil userId={user.id} propio />

        {/* Estar a los dos lados funcionaba, pero nadie sabía que se podía. */}
        {invitar && (
          <section>
            <TituloSeccion>
              <ArrowLeftRight /> Los dos lados
            </TituloSeccion>
            <div className="rounded-xl border border-border bg-muted/30 p-4">
            <p className="text-sm font-medium">
              {invitar === 'buscar'
                ? '¿Ahora eres tú quien lo está pasando?'
                : '¿Te ves con fuerzas para acompañar a alguien?'}
            </p>
            <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
              {invitar === 'buscar'
                ? 'Acompañar no te quita el derecho a que te acompañen. Añade el tema que estás viviendo y marca «Lo estoy viviendo»: seguirás acompañando en lo tuyo y verás a quien ya pasó por lo nuevo.'
                : 'Si algo de lo que viviste ya lo llevas mejor, puedes acompañar en ese tema a quien empieza. Marca «Lo viví» en él; en lo demás sigues buscando apoyo igual.'}
            </p>
            <Link
              href="/dashboard/perfil/editar"
              className={cn(buttonVariants({ variant: 'outline', size: 'sm' }), 'mt-3')}
            >
              {invitar === 'buscar' ? 'Añadir lo que estoy viviendo' : 'Elegir en qué puedo acompañar'}
            </Link>
            </div>
          </section>
        )}

        {lados.acompana && (
          <section>
            <TituloSeccion>
              <HeartHandshake /> Para quien acompaña
            </TituloSeccion>
            <Link
              href="/dashboard/acompanar"
              className="block rounded-xl border border-border p-4 transition-colors hover:bg-muted/40"
            >
              <p className="text-sm font-semibold">Cómo acompañar: cinco claves</p>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                Qué hacer si alguien está en riesgo, qué no decir y cómo cuidarte tú. →
              </p>
            </Link>
          </section>
        )}

        <HowItWorks />
      </Pagina>
    </MarcoApp>
  )
}
