import { redirect } from 'next/navigation'
import type { Metadata } from 'next'
import { createClient, getUser } from '@/lib/supabase/server'
import { MarcoApp } from '@/components/marco-app'
import { Pagina, CabeceraPagina, Volver } from '@/components/pagina'
import { asociacionAprobada } from '@/lib/asociaciones-servidor'
import { FormularioEncuentro } from './formulario'

export const metadata: Metadata = { title: 'Convocar un encuentro' }

/** Lo convoca una asociación aprobada (la base lo vuelve a comprobar). */
export default async function NuevoEncuentroPage({ searchParams }: { searchParams: Promise<{ grupo?: string }> }) {
  const user = await getUser()
  if (!user) redirect('/auth/login')

  const mia = await asociacionAprobada(user.id)
  if (!mia) redirect('/dashboard/encuentros')

  const supabase = await createClient()
  const [{ grupo }, { data: grupos }] = await Promise.all([
    searchParams,
    supabase
      .from('grupos')
      .select('id, nombre')
      .eq('organizacion_id', mia.id)
      .is('archivado_en', null)
      .order('nombre'),
  ])

  return (
    <MarcoApp barra={false}>
      <Pagina ancho="estrecho" abajo="nada">
        <Volver href={grupo ? `/dashboard/grupos/${grupo}/tablon` : '/dashboard/encuentros'}>{grupo ? 'Tablón' : 'Encuentros'}</Volver>
        <CabeceraPagina titulo="Convocar un encuentro" siempreVisible>
          Una charla o una sesión de grupo, en persona o por videollamada. La dirección o el enlace solo lo ven quienes
          se apuntan.
        </CabeceraPagina>
        <FormularioEncuentro
          organizacionId={mia.id}
          grupos={(grupos ?? []) as { id: string; nombre: string }[]}
          grupoInicial={grupo ?? ''}
        />
      </Pagina>
    </MarcoApp>
  )
}
