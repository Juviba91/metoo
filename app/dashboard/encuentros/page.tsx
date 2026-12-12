import Link from 'next/link'
import { redirect } from 'next/navigation'
import type { Metadata } from 'next'
import { CalendarDays, Plus } from 'lucide-react'
import { createClient, getUser } from '@/lib/supabase/server'
import { MarcoApp } from '@/components/marco-app'
import { Pagina, CabeceraPagina, TituloSeccion, Volver } from '@/components/pagina'
import { EstadoVacio } from '@/components/estado-vacio'
import { TarjetaEncuentro } from '@/components/tarjeta-encuentro'
import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { misAsociaciones } from '@/lib/asociaciones-servidor'
import { precargarBarra } from '@/lib/barra'
import type { EncuentroFila } from '@/types/database'

export const metadata: Metadata = { title: 'Encuentros' }

/**
 * Los encuentros que vienen: charlas y sesiones de las asociaciones, y los de
 * tus grupos. Los tuyos (a los que vas) primero.
 */
export default async function EncuentrosPage() {
  const user = await getUser()
  if (!user) redirect('/auth/login')
  precargarBarra()

  const supabase = await createClient()
  const [{ data }, { paraCrear }] = await Promise.all([supabase.rpc('encuentros_visibles'), misAsociaciones(user.id)])
  const todos = (data ?? []) as EncuentroFila[]
  const mios = todos.filter((e) => e.me_apunte || e.soy_dueno)
  const otros = todos.filter((e) => !e.me_apunte && !e.soy_dueno && !e.cancelado)

  return (
    <MarcoApp>
      <Pagina ancho="ancho">
        <Volver href="/dashboard/grupos">Grupos</Volver>
        <CabeceraPagina titulo="Encuentros">
          Charlas y sesiones de grupo que convocan las asociaciones, en persona o por videollamada.
        </CabeceraPagina>

        {paraCrear.length > 0 && (
          <Link href="/dashboard/encuentros/nuevo" className={cn(buttonVariants(), 'gap-2')}>
            <Plus className="size-4" /> Convocar un encuentro
          </Link>
        )}

        {todos.length === 0 && (
          <EstadoVacio icono={<CalendarDays />}>
            <p>Ahora mismo no hay encuentros convocados.</p>
          </EstadoVacio>
        )}

        <Lista titulo={paraCrear.length > 0 ? 'Los tuyos y los de tu asociación' : 'A los que vas'} encuentros={mios} />
        <Lista titulo={mios.length ? 'Otros encuentros' : 'Próximos encuentros'} encuentros={otros} />
      </Pagina>
    </MarcoApp>
  )
}

function Lista({ titulo, encuentros }: { titulo: string; encuentros: EncuentroFila[] }) {
  if (encuentros.length === 0) return null
  return (
    <section>
      <TituloSeccion>{titulo}</TituloSeccion>
      <div className="grid gap-3 sm:grid-cols-2">
        {encuentros.map((e) => (
          <TarjetaEncuentro key={e.id} encuentro={e} conAsociacion />
        ))}
      </div>
    </section>
  )
}
