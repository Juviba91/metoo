import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import type { Metadata } from 'next'
import { CalendarDays, Clock, MapPin, Users, Video } from 'lucide-react'
import { createClient, getUser } from '@/lib/supabase/server'
import { MarcoApp } from '@/components/marco-app'
import { Pagina, CabeceraPagina, TituloSeccion, Volver } from '@/components/pagina'
import { Aviso } from '@/components/ui/aviso'
import { cuandoEs } from '@/lib/fechas'
import { MODALIDAD, textoPlazas, yaEmpezo } from '@/lib/encuentros'
import { Apuntarse, CancelarEncuentro, Desapuntarse, EnEspera } from './encuentro-cliente'

export const metadata: Metadata = { title: 'Encuentro' }

/**
 * Un encuentro. El lugar (o el enlace de la videollamada) y quién va solo los
 * ven quienes se apuntan y la asociación: es la dirección de donde se reúne
 * gente que lo está pasando mal.
 */
export default async function EncuentroPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const user = await getUser()
  if (!user) redirect(`/auth/login?next=/dashboard/encuentros/${id}`)

  const supabase = await createClient()
  const [{ data }, { data: puesto }] = await Promise.all([
    supabase.rpc('ficha_encuentro', { p_encuentro: id }),
    // Mi puesto en la lista de espera, si estoy. Si la función aún no existe, null.
    supabase.rpc('mi_puesto_espera', { p_encuentro: id }),
  ])
  const e = (data ?? [])[0]
  if (!e) notFound()

  const lleno = e.plazas !== null && e.apuntados >= e.plazas
  const pasado = yaEmpezo(e.empieza_en)
  const Icono = e.modalidad === 'online' ? Video : MapPin

  return (
    <MarcoApp>
      <Pagina ancho="estrecho">
        <Volver href={e.grupo_id ? `/dashboard/grupos/${e.grupo_id}/tablon` : '/dashboard/encuentros'}>
          {e.grupo ?? 'Encuentros'}
        </Volver>

        <CabeceraPagina titulo={e.titulo} siempreVisible>
          {e.slug ? (
            <Link href={`/asociaciones/${e.slug}`} className="underline">
              {e.organizacion}
            </Link>
          ) : (
            e.organizacion
          )}
          {e.grupo && ` · Solo para el grupo «${e.grupo}»`}
        </CabeceraPagina>

        {e.cancelado && (
          <Aviso role="status" titulo="Este encuentro se ha cancelado">
            <p>Si estabas apuntado, te lo hemos dicho por correo.</p>
          </Aviso>
        )}

        <ul className="space-y-2 text-sm">
          <li className="flex items-center gap-2">
            <CalendarDays className="size-4 text-muted-foreground" /> {cuandoEs(e.empieza_en)}
          </li>
          <li className="flex items-center gap-2">
            <Clock className="size-4 text-muted-foreground" /> {e.duracion_min} minutos
          </li>
          <li className="flex items-start gap-2">
            <Icono className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
            <span>
              {MODALIDAD[e.modalidad]}
              {e.lugar ? (
                <>
                  {': '}
                  {e.modalidad === 'online' ? (
                    <a href={e.lugar} target="_blank" rel="noopener noreferrer" className="break-all underline">
                      {e.lugar}
                    </a>
                  ) : (
                    <span className="font-medium">{e.lugar}</span>
                  )}
                </>
              ) : (
                <span className="text-muted-foreground"> · {e.modalidad === 'online' ? 'el enlace' : 'la dirección'} se ve al apuntarte</span>
              )}
            </span>
          </li>
          <li className="flex items-center gap-2">
            <Users className="size-4 text-muted-foreground" /> {textoPlazas(e.plazas, e.apuntados)}
          </li>
        </ul>

        {e.descripcion && <p className="whitespace-pre-line leading-relaxed">{e.descripcion}</p>}

        {!e.cancelado &&
          !pasado &&
          !e.soy_dueno &&
          (e.me_apunte ? (
            <Desapuntarse id={e.id} />
          ) : puesto ? (
            <EnEspera id={e.id} puesto={puesto} />
          ) : (
            <Apuntarse id={e.id} lleno={lleno} />
          ))}

        {e.asistentes && (
          <section>
            <TituloSeccion descripcion="Lo ven quienes van y la asociación.">Quién va</TituloSeccion>
            {e.asistentes.length === 0 ? (
              <p className="text-sm text-muted-foreground">Todavía no se ha apuntado nadie.</p>
            ) : (
              <p className="text-sm">{e.asistentes.join(' · ')}</p>
            )}
          </section>
        )}

        {e.soy_dueno && !e.cancelado && !pasado && <CancelarEncuentro id={e.id} />}

        <p className="text-xs leading-relaxed text-muted-foreground">
          Los encuentros los organiza la asociación. No son atención profesional ni un servicio de urgencia: si estás en
          peligro, llama al 112.
        </p>
      </Pagina>
    </MarcoApp>
  )
}
