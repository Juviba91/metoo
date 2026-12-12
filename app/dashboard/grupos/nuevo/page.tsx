import { redirect } from 'next/navigation'
import { createClient, getUser } from '@/lib/supabase/server'
import { Pagina, CabeceraPagina, Volver } from '@/components/pagina'
import { FormularioGrupo } from './formulario'
import type { Metadata } from 'next'
import { MarcoApp } from '@/components/marco-app'
import { asociacionAprobada } from '@/lib/asociaciones-servidor'

export const metadata: Metadata = { title: 'Crear un grupo' }

/** Crea grupos una asociación aprobada (la base lo vuelve a comprobar). */
export default async function NuevoGrupoPage() {
  const user = await getUser()
  if (!user) redirect('/auth/login')

  const supabase = await createClient()
  const [mia, { data: temas }] = await Promise.all([
    asociacionAprobada(user.id),
    supabase.from('hashtags').select('id, label').order('label'),
  ])
  if (!mia) redirect('/dashboard/grupos')

  return (
    <MarcoApp barra={false}>
      <Pagina ancho="estrecho" abajo="nada">
        <Volver href="/dashboard/grupos">Grupos</Volver>
        <CabeceraPagina titulo="Crear un grupo" siempreVisible>
          Lo llevará {mia.nombre}: veréis quién entra y todo lo que se escribe, y aprobaréis el material antes de que
          lo vean los demás.
        </CabeceraPagina>
        <FormularioGrupo
          temas={(temas ?? []) as { id: string; label: string }[]}
          organizacionId={mia.id}
        />
      </Pagina>
    </MarcoApp>
  )
}
