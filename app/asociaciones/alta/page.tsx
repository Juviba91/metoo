import Link from 'next/link'
import type { Metadata } from 'next'
import { BadgeCheck, BarChart3, CalendarDays, Megaphone, MessagesSquare, Search, ShieldCheck, Users } from 'lucide-react'
import { getUser } from '@/lib/supabase/server'
import { miAsociacion } from '@/lib/asociaciones-servidor'
import { MarcoPublico } from '@/components/marco-publico'
import { Pagina, CabeceraPagina, TituloSeccion } from '@/components/pagina'
import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export const metadata: Metadata = {
  title: 'Para asociaciones',
  description:
    'Gratis para asociaciones: grupos de apoyo online moderados por vuestro equipo, encuentros, ficha pública e informe de actividad.',
  alternates: { canonical: '/asociaciones/alta' },
}

const QUE = [
  {
    icono: MessagesSquare,
    titulo: 'Grupos de apoyo online',
    texto:
      'Abiertos, pidiendo entrar o solo con invitación. La gente habla entre sí con su alias, sin nombre ni cara: es lo que hace que alguien se atreva a escribir.',
  },
  {
    icono: ShieldCheck,
    titulo: 'Moderados por vosotros',
    texto:
      'Veis quién entra y todo lo que se escribe, ocultáis mensajes, aprobáis el material y os avisamos por correo si alguien escribe algo que suena a riesgo.',
  },
  {
    icono: Users,
    titulo: 'Con vuestro equipo',
    texto:
      'Psicólogas, coordinación, voluntariado: cada persona entra con su cuenta y lleva los grupos con la insignia de la asociación.',
  },
  {
    icono: Megaphone,
    titulo: 'Tablón del grupo',
    texto: 'Aviso fijado (con correo a los miembros), bienvenida para quien llega y encuestas anónimas para saber qué necesitan.',
  },
  {
    icono: CalendarDays,
    titulo: 'Encuentros con plazas',
    texto: 'Charlas o sesiones, en persona o por videollamada. La gente se apunta y la dirección solo la ve quien va.',
  },
  {
    icono: Search,
    titulo: 'Os encuentran',
    texto:
      'Ficha pública en Google con vuestros grupos, encuentros y recursos; os mostramos a quien busca apoyo en vuestros temas; cartel con QR y botón para vuestra web.',
  },
  {
    icono: BarChart3,
    titulo: 'Informe para memorias',
    texto: 'Cifras por meses de personas, actividad y encuentros, sin nombres. Se guarda en PDF para la memoria anual o una subvención.',
  },
  {
    icono: BadgeCheck,
    titulo: 'Gratis',
    texto: 'Sin cuotas ni letra pequeña. Lo único que os pedimos es cuidar de vuestros grupos.',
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
    const org = await miAsociacion(user.id)
    destino = org ? '/dashboard/asociacion' : '/onboarding/asociacion'
    if (org) boton = 'Ir al panel de la asociación'
  }

  return (
    <MarcoPublico>
      <Pagina ancho="normal">
        <CabeceraPagina titulo="Para asociaciones" siempreVisible>
          metoo conecta a quien atraviesa un momento difícil con gente que ya pasó por lo mismo. Las asociaciones podéis
          llevar aquí vuestros propios grupos, gratis.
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
            <ShieldCheck /> Lo que os pedimos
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
