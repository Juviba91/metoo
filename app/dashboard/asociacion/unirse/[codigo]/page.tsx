import Link from 'next/link'
import { redirect } from 'next/navigation'
import type { Metadata } from 'next'
import { createClient, getUser } from '@/lib/supabase/server'
import { Pagina, CabeceraPagina } from '@/components/pagina'
import { MarcoApp } from '@/components/marco-app'
import { EstadoVacio } from '@/components/estado-vacio'
import { textoEquipo } from '@/lib/asociaciones'
import { UnirseAEquipo } from './unirse'

export const metadata: Metadata = { title: 'Unirte al equipo' }

/**
 * Adonde lleva el enlace que la asociación pasa a su gente. Se entra con la
 * cuenta personal de siempre, después de leer y aceptar lo que implica.
 */
export default async function UnirseEquipoPage({ params }: { params: Promise<{ codigo: string }> }) {
  const { codigo } = await params
  const user = await getUser()
  if (!user) redirect(`/auth/login?next=/dashboard/asociacion/unirse/${encodeURIComponent(codigo)}`)

  const supabase = await createClient()
  const [{ data: perfil }, { data: fichas }] = await Promise.all([
    supabase.from('profiles').select('id').eq('id', user.id).maybeSingle(),
    supabase.rpc('ficha_equipo', { p_codigo: codigo }),
  ])
  if (!perfil) redirect('/onboarding')
  const ficha = ((fichas ?? []) as { organizacion_id: string; nombre: string; slug: string | null; ya_dentro: boolean }[])[0]

  return (
    <MarcoApp>
      <Pagina ancho="estrecho">
        {!ficha ? (
          <EstadoVacio icono="🔗">
            <p>Este enlace ya no vale.</p>
            <p>Pide a la asociación que te pase el nuevo.</p>
          </EstadoVacio>
        ) : ficha.organizacion_id === user.id ? (
          <EstadoVacio icono="🔗">
            <p>Este es el enlace de tu asociación: pásaselo a tu equipo.</p>
          </EstadoVacio>
        ) : ficha.ya_dentro ? (
          <EstadoVacio icono="✅">
            <p>Ya formas parte del equipo de {ficha.nombre}.</p>
            <p>
              <Link href="/dashboard/grupos" className="underline">
                Ir a los grupos
              </Link>
            </p>
          </EstadoVacio>
        ) : (
          <>
            <CabeceraPagina titulo={`Equipo de ${ficha.nombre}`} siempreVisible>
              {ficha.nombre} te invita a llevar sus grupos en metoo con tu cuenta.
            </CabeceraPagina>
            <UnirseAEquipo codigo={codigo} condiciones={textoEquipo(ficha.nombre)} />
          </>
        )}
      </Pagina>
    </MarcoApp>
  )
}
