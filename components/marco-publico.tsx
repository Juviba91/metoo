import { getUser } from '@/lib/supabase/server'
import { MarcoApp } from '@/components/marco-app'
import { SiteHeaderPublic } from '@/components/site-header-public'
import { SiteFooter } from '@/components/site-footer'

/**
 * El marco de las páginas públicas que también se abren con sesión (guías,
 * asociaciones).
 *
 * Son públicas para que se puedan abrir sin cuenta desde un enlace reenviado,
 * pero quien entra con sesión está dentro de la app: con la cabecera pública
 * perdía las pestañas y la barra inferior, y parecía otra web.
 */
export async function MarcoPublico({ children }: { children: React.ReactNode }) {
  const user = await getUser()

  if (!user) {
    return (
      <div className="flex min-h-screen flex-col bg-background text-foreground">
        <SiteHeaderPublic />
        {children}
        <SiteFooter />
      </div>
    )
  }

  return <MarcoApp>{children}</MarcoApp>
}
