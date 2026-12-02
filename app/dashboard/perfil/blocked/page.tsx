import { createClient, getUser } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { Shield } from 'lucide-react'
import { getBlockedUsers } from '@/app/safety/actions'
import { BlockButton } from '@/components/block-button'
import { Pagina, CabeceraPagina, Volver } from '@/components/pagina'
import type { Metadata } from 'next'
import { EstadoVacio } from '@/components/estado-vacio'
import { MarcoApp } from '@/components/marco-app'
import { precargarBarra } from '@/lib/barra'

export const metadata: Metadata = { title: 'Usuarios bloqueados' }

export default async function BlockedUsersPage() {
  const supabase = await createClient()
  const user = await getUser()

  if (!user) redirect('/auth/login')
  precargarBarra()

  const blockedIds = await getBlockedUsers()

  let blockedProfiles: any[] = []
  if (blockedIds.length > 0) {
    const { data } = await supabase
      .from('profiles')
      .select('id, alias, city, bio')
      .in('id', blockedIds)

    blockedProfiles = data ?? []
  }

  return (
    <MarcoApp>
      <Pagina ancho="estrecho">
        <Volver href="/dashboard/perfil">Perfil</Volver>

        <CabeceraPagina titulo="Usuarios bloqueados">Gestiona los usuarios que has bloqueado.</CabeceraPagina>

        {blockedProfiles.length > 0 ? (
          <div className="space-y-3">
            {blockedProfiles.map((profile) => (
              <div
                key={profile.id}
                className="flex items-start justify-between gap-4 rounded-xl border border-border p-4"
              >
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{profile.alias}</p>
                  {profile.city && (
                    <p className="text-sm text-muted-foreground">{profile.city}</p>
                  )}
                  {profile.bio && (
                    <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">
                      {profile.bio}
                    </p>
                  )}
                </div>
                <BlockButton userId={profile.id} isBlocked={true} />
              </div>
            ))}
          </div>
        ) : (
          <EstadoVacio icono={<Shield />}>
            <p>
              No tienes usuarios bloqueados
            </p>
            <p>
              Los usuarios que bloquees aparecerán aquí
            </p>
          </EstadoVacio>
        )}
      </Pagina>
    </MarcoApp>
  )
}
