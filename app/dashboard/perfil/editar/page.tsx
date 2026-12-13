import { createClient, getUser } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { EditForm } from '../edit-form'
import type { UserRole } from '@/types/database'
import type { Metadata } from 'next'
import { Pagina, CabeceraPagina, Volver } from '@/components/pagina'
import { MarcoApp } from '@/components/marco-app'
import { precargarBarra } from '@/lib/barra'
import { miAsociacion } from '@/lib/asociaciones-servidor'

export const metadata: Metadata = { title: 'Editar perfil' }

export default async function EditarPerfilPage() {
  const supabase = await createClient()
  const user = await getUser()

  if (!user) redirect('/auth/login')
  precargarBarra()

  const [{ data: profile }, { data: allHashtags }] = await Promise.all([
    supabase
      .from('profiles')
      .select('alias, city, bio, role, is_active, stage, support_modes, profile_hashtags(hashtag_id, role, hashtags(id, slug, label))')
      .eq('id', user.id)
      .single(),
    supabase.from('hashtags').select('id, slug, label').order('label'),
  ])

  if (!profile) redirect('/onboarding')
  // Una asociación no tiene etapa, «cómo acompaña» ni bio de persona: edita su ficha en su Perfil.
  if (await miAsociacion(user.id)) redirect('/dashboard/perfil')

  const profileHashtags = (profile.profile_hashtags as any[])
    ?.map((ph: any) => ph.hashtags)
    .filter(Boolean) ?? []

  // De qué lado está en cada tema (id del tema -> papel).
  const rolesDeTemas = Object.fromEntries(
    ((profile.profile_hashtags ?? []) as { hashtag_id: string; role: 'seeker' | 'volunteer' }[]).map(
      (ph) => [ph.hashtag_id, ph.role],
    ),
  )

  return (
    <MarcoApp>
      <Pagina ancho="estrecho">
        <Volver href="/dashboard/perfil">Perfil</Volver>

        <CabeceraPagina titulo="Editar perfil" />

        <EditForm
          initial={{
            alias: profile.alias,
            city: profile.city,
            bio: profile.bio,
            hashtags: profileHashtags,
            roles: rolesDeTemas,
            isActive: profile.is_active ?? true,
            stage: profile.stage ?? null,
            supportModes: profile.support_modes ?? [],
          }}
          role={profile.role as UserRole}
          suggestions={allHashtags ?? []}
        />
      </Pagina>
    </MarcoApp>
  )
}
