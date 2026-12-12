import Link from 'next/link'
import type { Metadata } from 'next'
import { BadgeCheck, MessagesSquare, Search, ShieldCheck, Users } from 'lucide-react'
import { createClient, getUser } from '@/lib/supabase/server'
import { MarcoPublico } from '@/components/marco-publico'
import { Pagina, CabeceraPagina, TituloSeccion } from '@/components/pagina'
import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export const metadata: Metadata = {
  title: 'Para asociaciones',
  description:
    'Grupos de apoyo online para la gente que acompañáis, moderados por vuestro equipo, y una ficha pública de la asociación.',
  alternates: { canonical: '/asociaciones/alta' },
}

const QUE = [
  {
    icono: MessagesSquare,
    titulo: 'Grupos de apoyo online',
    texto:
      'Abiertos o con invitación, de un tema. La gente habla entre sí con su alias, sin dar su nombre ni su cara: es lo que hace que alguien se atreva a escribir.',
  },
  {
    icono: ShieldCheck,
    titulo: 'Moderados por vosotros',
    texto:
      'Veis quién entra y todo lo que se escribe, ocultáis mensajes, sacáis a quien no respeta y aprobáis el material antes de que se comparta.',
  },
  {
    icono: Users,
    titulo: 'Con vuestro equipo',
    texto:
      'Psicólogas, coordinación, voluntariado: cada persona entra con su cuenta y lleva los grupos con la insignia de la asociación.',
  },
  {
    icono: Search,
    titulo: 'Ficha pública',
    texto:
      'Una página vuestra en metoo, con quiénes sois, vuestros temas, la web, el contacto y los grupos abiertos. Se encuentra en Google.',
  },
]

/**
 * Lo que se le enseña a una asociación antes de darse de alta. El botón lleva
 * al alta (pasando por el login si hace falta), o al panel si ya lo es.
 */
export default async function ParaAsociacionesPage() {
  const user = await getUser()
  let destino = '/auth/login?next=/onboarding/asociacion'
  let boton = 'Dar de alta la asociación'
  if (user) {
    const supabase = await createClient()
    const { data: org } = await supabase.from('organizaciones').select('profile_id').eq('profile_id', user.id).maybeSingle()
    destino = org ? '/dashboard/asociacion' : '/onboarding/asociacion'
    if (org) boton = 'Ir al panel de la asociación'
  }

  return (
    <MarcoPublico>
      <Pagina ancho="normal">
        <CabeceraPagina titulo="Para asociaciones" siempreVisible>
          metoo conecta a quien atraviesa un momento difícil con gente que ya pasó por lo mismo. Las asociaciones podéis
          llevar aquí vuestros propios grupos.
        </CabeceraPagina>

        <div className="grid gap-3 sm:grid-cols-2">
          {QUE.map(({ icono: Icono, titulo, texto }) => (
            <div key={titulo} className="rounded-xl border border-border p-4">
              <Icono className="size-5 text-primary" />
              <p className="mt-2 font-semibold">{titulo}</p>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{texto}</p>
            </div>
          ))}
        </div>

        <section>
          <TituloSeccion>Cómo es el alta</TituloSeccion>
          <ol className="ml-5 list-decimal space-y-2 text-sm leading-relaxed text-muted-foreground">
            <li>
              Entráis con un correo de la entidad (por ejemplo, info@…). Esa es la cuenta de la asociación, aparte de las
              cuentas personales.
            </li>
            <li>Rellenáis nombre, nombre legal, CIF, contacto y temas. Son cinco minutos.</li>
            <li>Lo revisamos a mano y os escribimos cuando esté aprobada. Desde ese momento podéis crear grupos e invitar al equipo.</li>
          </ol>
        </section>

        <section>
          <TituloSeccion>
            <BadgeCheck /> Lo que os pedimos
          </TituloSeccion>
          <ul className="ml-5 list-disc space-y-2 text-sm leading-relaxed text-muted-foreground">
            <li>Ser una entidad registrada, con CIF.</li>
            <li>Moderar vuestros grupos y tratar lo que se escribe en ellos como confidencial.</li>
            <li>
              No pedir a nadie su nombre, su foto ni datos que la identifiquen: el anonimato es lo que protege a quien
              escribe.
            </li>
            <li>
              Recordar que los grupos no son un servicio de urgencias: ante un riesgo, el 112. Las condiciones completas
              están en los{' '}
              <Link href="/terminos#asociaciones" className="underline">
                términos
              </Link>
              .
            </li>
          </ul>
        </section>

        <p className="text-sm text-muted-foreground">
          Estamos preparando encuentros con fecha y plazas, avisos al grupo y un informe de actividad con cifras anónimas
          para vuestras memorias.
        </p>

        <div className="flex flex-wrap items-center gap-3">
          <Link href={destino} className={cn(buttonVariants())}>
            {boton}
          </Link>
          <Link href="/asociaciones" className="text-sm text-muted-foreground underline hover:text-foreground">
            Ver las asociaciones que ya están
          </Link>
        </div>
      </Pagina>
    </MarcoPublico>
  )
}
