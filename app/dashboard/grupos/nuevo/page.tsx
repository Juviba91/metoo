import { redirect } from 'next/navigation'
import { createClient, getUser } from '@/lib/supabase/server'
import { SiteHeader } from '@/components/site-header'
import { Pagina, CabeceraPagina, Volver } from '@/components/pagina'
import { FormularioGrupo } from './formulario'
import type { Metadata } from 'next'

export const metadata: Metadata = { title: 'Crear un grupo' }

/** Solo una organización crea grupos (la base lo vuelve a comprobar). */
export default async function NuevoGrupoPage() {
  const user = await getUser()
  if (!user) redirect('/auth/login')

  const supabase = await createClient()
  const [{ data: org }, { data: temas }] = await Promise.all([
    supabase.from('organizaciones').select('nombre').eq('profile_id', user.id).maybeSingle(),
    supabase.from('hashtags').select('id, label').order('label'),
  ])
  if (!org) redirect('/dashboard/grupos')

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <SiteHeader />
      <Pagina ancho="estrecho" abajo="nada">
        <Volver href="/dashboard/grupos">Grupos</Volver>
        <CabeceraPagina titulo="Crear un grupo" siempreVisible>
          Lo llevará {org.nombre}: verás quién entra y todo lo que se escribe, y aprobarás el material antes de que
          lo vean los demás.
        </CabeceraPagina>
        <FormularioGrupo temas={(temas ?? []) as { id: string; label: string }[]} />
      </Pagina>
    </div>
  )
}
