import { SiteHeader, SiteHeaderShell } from '@/components/site-header'
import { SiteFooter } from '@/components/site-footer'
import { BottomNav } from '@/components/bottom-nav'
import { FeedbackBubble } from '@/components/feedback-bubble'
import { contadoresBarra } from '@/lib/barra'

/**
 * El marco de las pantallas de la app con sesión: la cabecera de siempre, el
 * pie en el ordenador, la barra de abajo en el móvil con sus globos y, donde
 * toca, la burbuja de opinión. Antes cada pantalla lo montaba a mano.
 */
export async function MarcoApp({
  children,
  burbuja = false,
  barra = true,
}: {
  children: React.ReactNode
  burbuja?: boolean
  /** Sin barra de abajo ni pie: admin, consentimiento, crear un grupo. */
  barra?: boolean
}) {
  if (!barra) {
    return (
      <div className="flex min-h-screen flex-col bg-background">
        <SiteHeader />
        {children}
      </div>
    )
  }
  const { pendientes, noLeidos } = await contadoresBarra()
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <SiteHeader />
      {children}
      <SiteFooter className="hidden sm:block" />
      {burbuja && <FeedbackBubble />}
      <BottomNav pendingCount={pendientes} chatUnread={noLeidos} />
    </div>
  )
}

/** Lo mismo mientras carga (loading.tsx): sin consultas, con la barra sin globos. */
export function MarcoAppEsqueleto({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <SiteHeaderShell />
      {children}
      <BottomNav />
    </div>
  )
}
