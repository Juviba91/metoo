import { redirect } from 'next/navigation'
import type { Metadata } from 'next'
import { createClient, getUser } from '@/lib/supabase/server'
import { signOut } from '@/app/auth/actions'
import { Button } from '@/components/ui/button'
import { CabeceraPagina, Pagina } from '@/components/pagina'
import { FormularioAlta } from './formulario'

export const metadata: Metadata = { title: 'Alta de asociación' }

/**
 * El alta de una asociación: el camino aparte del de quien busca o acompaña.
 * Se llega desde /asociaciones/alta, ya con la sesión iniciada con el correo
 * de la entidad.
 *
 * La cuenta de una asociación va aparte de la de cualquier persona: si este
 * correo ya tiene perfil personal, se explica y se ofrece salir para entrar con
 * otro. La persona puede luego unirse al equipo con su cuenta de siempre.
 */
export default async function AltaAsociacionPage() {
  const user = await getUser()
  if (!user) redirect('/auth/login?next=/onboarding/asociacion')

  const supabase = await createClient()
  const [{ data: perfil }, { data: org }, { data: temas }] = await Promise.all([
    supabase.from('profiles').select('id').eq('id', user.id).maybeSingle(),
    supabase.from('organizaciones').select('profile_id').eq('profile_id', user.id).maybeSingle(),
    supabase.from('hashtags').select('id, label').order('label'),
  ])
  if (org) redirect('/dashboard/asociacion')

  return (
    <div className="flex min-h-screen flex-col">
      <Pagina ancho="estrecho" abajo="nada">
        <CabeceraPagina titulo="Alta de asociación" siempreVisible>
          Rellenad los datos de la entidad. Lo revisamos a mano y, cuando esté aprobada, podréis crear grupos, invitar
          a vuestro equipo y tendréis ficha pública.
        </CabeceraPagina>

        {perfil ? (
          <div className="space-y-4 rounded-xl border border-border p-5 text-sm leading-relaxed">
            <p className="font-semibold">Este correo ya es una cuenta personal</p>
            <p className="text-muted-foreground">
              La asociación necesita su propia cuenta, con un correo de la entidad (por ejemplo, info@…). Sal y vuelve a
              entrar con ese correo.
            </p>
            <p className="text-muted-foreground">
              Con tu cuenta de siempre podrás unirte después al equipo de la asociación, con el enlace que os daremos.
            </p>
            <form action={signOut}>
              <Button type="submit" variant="outline">
                Salir para entrar con otro correo
              </Button>
            </form>
          </div>
        ) : (
          <FormularioAlta temas={(temas ?? []) as { id: string; label: string }[]} />
        )}
      </Pagina>
    </div>
  )
}
