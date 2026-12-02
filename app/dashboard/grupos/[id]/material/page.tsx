import { notFound, redirect } from 'next/navigation'
import { ExternalLink, FileText } from 'lucide-react'
import { createClient, getUser } from '@/lib/supabase/server'
import { MarcoChat } from '@/components/chat/marco-chat'
import { CabeceraGrupo } from '@/components/cabecera-grupo'
import { Pagina, TituloSeccion } from '@/components/pagina'
import { cargarGrupo } from '@/lib/grupos-servidor'
import { SubirMaterial, AccionesMaterial } from './material-cliente'
import { fecha } from '@/lib/fechas'
import type { Metadata } from 'next'
import { EstadoVacio } from '@/components/estado-vacio'

export const metadata: Metadata = { title: 'Material del grupo' }

function dominio(url: string) {
  try {
    return new URL(url).hostname
  } catch {
    return url
  }
}

/**
 * Enlaces y archivos del grupo. Lo que sube la organización sale publicado; lo
 * de los demás espera a que ella lo apruebe y, mientras, solo lo ve quien lo
 * subió (lo decide la política de la base, no esta pantalla).
 */
export default async function MaterialPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const user = await getUser()
  if (!user) redirect('/auth/login')

  const { dentro, grupo } = await cargarGrupo(id, user.id)
  if (!grupo) notFound()
  if (!dentro) redirect(`/dashboard/grupos/${id}`)

  const supabase = await createClient()
  const { data } = await supabase
    .from('grupo_materiales')
    .select('id, autor_id, titulo, url, archivo_path, archivo_nombre, estado, creado_en, profiles(alias)')
    .eq('grupo_id', id)
    .order('creado_en', { ascending: false })

  const materiales = (data ?? []) as any[]
  const pendientes = materiales.filter((m) => m.estado === 'pendiente')
  const publicados = materiales.filter((m) => m.estado === 'publicado')

  const fila = (m: any) => {
    const deLaOrg = m.autor_id === grupo.organizacionId
    const href = m.url ?? `/dashboard/grupos/${id}/material/${m.id}`
    return (
      <li key={m.id} className="rounded-xl border border-border p-4">
        <div className="flex items-start gap-3">
          {m.url ? <ExternalLink className="mt-0.5 size-4 shrink-0 text-muted-foreground" /> : <FileText className="mt-0.5 size-4 shrink-0 text-muted-foreground" />}
          <div className="min-w-0 flex-1">
            <a href={href} target="_blank" rel="noopener noreferrer nofollow" className="font-medium underline-offset-2 hover:underline">
              {m.titulo}
            </a>
            <p className="mt-0.5 truncate text-xs text-muted-foreground">
              {m.url ? dominio(m.url) : m.archivo_nombre} · {deLaOrg ? grupo.organizacion : (m.profiles?.alias ?? 'Alguien')} ·{' '}
              {fecha(m.creado_en)}
            </p>
          </div>
        </div>
        <AccionesMaterial
          grupoId={id}
          materialId={m.id}
          pendiente={m.estado === 'pendiente'}
          puedeRevisar={grupo.soyDueno}
          puedeBorrar={grupo.soyDueno || m.autor_id === user.id}
        />
      </li>
    )
  }

  return (
    <MarcoChat pantalla={false}>
        <CabeceraGrupo
          grupoId={id}
          nombre={grupo.nombre}
          detalle={grupo.detalle}
          volver={`/dashboard/grupos/${id}`}
          activa="material"
          pendientes={grupo.soyDueno ? pendientes.length : 0}
        />
        <Pagina>
          {pendientes.length > 0 && (
            <section>
              <TituloSeccion
                descripcion={
                  <>
                  {grupo.soyDueno
                    ? 'Nadie más lo ve hasta que lo publiques.'
                    : `Solo lo ves tú hasta que ${grupo.organizacion} lo apruebe.`}
                  </>
                }
              >
                {grupo.soyDueno ? 'Pendiente de aprobar' : 'Lo que has subido'}
              </TituloSeccion>
              <ul className="space-y-3">{pendientes.map(fila)}</ul>
            </section>
          )}

          <section>
            <TituloSeccion>Material del grupo</TituloSeccion>
            {publicados.length === 0 ? (
              <EstadoVacio>
                Todavía no hay nada. Puede ser una guía, un folleto o un enlace que te sirvió.
              </EstadoVacio>
            ) : (
              <ul className="space-y-3">{publicados.map(fila)}</ul>
            )}
          </section>

          <SubirMaterial grupoId={id} soyDueno={grupo.soyDueno} organizacion={grupo.organizacion} />
        </Pagina>
    </MarcoChat>
  )
}
