import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import type { Metadata } from 'next'
import { CalendarDays, ListChecks, Megaphone, Plus } from 'lucide-react'
import { createClient, getUser } from '@/lib/supabase/server'
import { MarcoChat } from '@/components/chat/marco-chat'
import { CabeceraGrupo } from '@/components/cabecera-grupo'
import { Pagina, TituloSeccion } from '@/components/pagina'
import { cargarGrupo } from '@/lib/grupos-servidor'
import { fecha } from '@/lib/fechas'
import { TarjetaEncuentro } from '@/components/tarjeta-encuentro'
import type { EncuentroFila } from '@/types/database'
import { Encuesta, FijarAviso, NuevaEncuesta } from './tablon-cliente'

export const metadata: Metadata = { title: 'Tablón del grupo' }

/**
 * Lo que no es conversación: la bienvenida, el aviso fijado, las encuestas y
 * los encuentros del grupo. Quien lleva el grupo, además, lo publica desde
 * aquí.
 */
export default async function TablonPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const user = await getUser()
  if (!user) redirect('/auth/login')

  const { dentro, grupo } = await cargarGrupo(id, user.id)
  if (!grupo) notFound()
  if (!dentro) redirect(`/dashboard/grupos/${id}`)

  const supabase = await createClient()
  const [{ data: encuestas }, { data: encuentros }] = await Promise.all([
    supabase.rpc('encuestas_de_grupo', { p_grupo: id }),
    supabase.rpc('encuentros_visibles'),
  ])
  const delGrupo = ((encuentros ?? []) as EncuentroFila[]).filter((e) => e.grupo_id === id && !e.cancelado)

  return (
    <MarcoChat pantalla={false}>
      <CabeceraGrupo grupoId={id} nombre={grupo.nombre} detalle={grupo.detalle} volver={`/dashboard/grupos/${id}`} activa="tablon" />
      <Pagina>
        {grupo.bienvenida && (
          <section className="rounded-xl bg-muted/50 p-4 text-sm leading-relaxed">
            <p className="mb-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">Bienvenida de {grupo.organizacion}</p>
            <p className="whitespace-pre-line">{grupo.bienvenida}</p>
          </section>
        )}

        <section>
          <TituloSeccion descripcion={grupo.avisoEn ? `Publicado el ${fecha(grupo.avisoEn)}.` : undefined}>
            <Megaphone /> Aviso
          </TituloSeccion>
          {/* Quien lo lleva lo ve en el editor; repetirlo arriba lo enseñaba dos veces. */}
          {grupo.soyDueno ? (
            <FijarAviso grupoId={id} actual={grupo.aviso ?? ''} />
          ) : grupo.aviso ? (
            <p className="whitespace-pre-line rounded-xl border border-border p-4 text-sm leading-relaxed">{grupo.aviso}</p>
          ) : (
            <p className="text-sm text-muted-foreground">Ahora mismo no hay ningún aviso.</p>
          )}
        </section>

        <section>
          <TituloSeccion descripcion="Anónimas: nadie, tampoco la asociación, ve quién vota qué. Solo los recuentos.">
            <ListChecks /> Encuestas
          </TituloSeccion>
          <div className="space-y-3">
            {(encuestas ?? []).length === 0 && <p className="text-sm text-muted-foreground">Todavía no hay encuestas.</p>}
            {(encuestas ?? []).map((e) => (
              <Encuesta key={e.id} grupoId={id} encuesta={e} soyDueno={grupo.soyDueno} />
            ))}
            {grupo.soyDueno && <NuevaEncuesta grupoId={id} />}
          </div>
        </section>

        <section>
          <TituloSeccion
            accion={
              grupo.soyDueno ? (
                <Link href={`/dashboard/encuentros/nuevo?grupo=${id}`} className="inline-flex items-center gap-1 text-sm text-muted-foreground underline hover:text-foreground">
                  <Plus className="size-4" /> Convocar
                </Link>
              ) : undefined
            }
          >
            <CalendarDays /> Encuentros del grupo
          </TituloSeccion>
          {delGrupo.length === 0 ? (
            <p className="text-sm text-muted-foreground">No hay encuentros convocados.</p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {delGrupo.map((e) => (
                <TarjetaEncuentro key={e.id} encuentro={e} />
              ))}
            </div>
          )}
        </section>
      </Pagina>
    </MarcoChat>
  )
}
