import { createClient, getUser } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { consentimientoAlDia } from '@/lib/legal'
import { destinoSeguro } from '@/lib/destino'
import { FormularioConsentimiento } from './formulario'
import type { Metadata } from 'next'
import { Pagina, CabeceraPagina } from '@/components/pagina'
import { MarcoApp } from '@/components/marco-app'

export const metadata: Metadata = { title: 'Antes de seguir' }

/**
 * Renovar el consentimiento. Aquí manda el middleware a quien no lo tiene al
 * día (ver `consentimientoAlDia`), y de aquí se vuelve a donde ibas.
 *
 * No hay pestañas abajo a propósito: hasta que no aceptes no se puede ir a
 * ningún otro sitio de la app, salvo a Ajustes para darse de baja.
 */
export default async function ConsentimientoPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>
}) {
  const supabase = await createClient()
  const user = await getUser()
  if (!user) redirect('/auth/login')

  const { next } = await searchParams
  const destino = destinoSeguro(next)

  const { data: perfil } = await supabase
    .from('profiles')
    .select('consentimiento_version, consentimiento_salud_en, edad_comprobada_en')
    .eq('id', user.id)
    .single()

  if (!perfil) redirect('/onboarding')
  if (consentimientoAlDia(perfil)) redirect(destino)

  const nuncaDioElDeSalud = perfil.consentimiento_salud_en === null

  return (
    <MarcoApp barra={false}>

      <Pagina ancho="estrecho" abajo="nada">
        <CabeceraPagina titulo="Antes de seguir" siempreVisible>
          Han cambiado los textos legales y necesitamos que los aceptes de nuevo
          {nuncaDioElDeSalud && ', y que nos des por separado el permiso para tratar la información sensible que cuentas'}
          . Seguir usando la app sin más no vale: tiene que ser un sí expreso.
        </CabeceraPagina>

        <div className="rounded-xl border border-border bg-muted/30 p-4 text-sm leading-relaxed text-muted-foreground">
          <p className="mb-2 font-semibold text-foreground">Lo que cambia</p>
          <ul className="ml-4 list-disc space-y-1.5">
            <li>
              Los correos de aviso de un mensaje ahora incluyen el texto del mensaje. Si
              prefieres que no salga de la app, desactiva los avisos por correo en Ajustes.
            </li>
            <li>
              Las guías son ahora por tema, sin hospital, y cada respuesta lleva el alias de
              quien la escribe. Hemos pedido a los buscadores que no las indexen.
            </li>
            <li>
              Si te das de baja, a la otra persona le queda la conversación durante un año
              como máximo. Después se borra sola.
            </li>
            <li>
              Te pedimos que confirmes con una casilla que tienes 16 años o más.
            </li>
            <li>
              El permiso para tratar información sensible va en su propia casilla, aparte de los
              textos.
            </li>
            <li>
              Quién está detrás de metoo: ahora es la Asociación Siette, sin ánimo de lucro.
            </li>
          </ul>
        </div>

        <FormularioConsentimiento destino={destino} />

        <p className="text-center text-xs text-muted-foreground">
          Si no estás de acuerdo, puedes{' '}
          <Link href="/dashboard/ajustes" className="underline underline-offset-2 hover:text-foreground">
            eliminar tu cuenta en Ajustes
          </Link>
          .
        </p>
      </Pagina>
    </MarcoApp>
  )
}
