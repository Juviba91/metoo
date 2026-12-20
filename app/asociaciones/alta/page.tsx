import Link from 'next/link'
import type { Metadata } from 'next'
import { BarChart3, CalendarDays, HandHeart, Inbox, Megaphone, MessagesSquare, Newspaper, Search, ShieldCheck, Users } from 'lucide-react'
import { TarjetaAsociacion } from '@/components/tarjeta-asociacion'
import { asociacionesPublicas } from '@/lib/asociaciones-publicas'
import { getUser } from '@/lib/supabase/server'
import { miAsociacion } from '@/lib/asociaciones-servidor'
import { MarcoPublico } from '@/components/marco-publico'
import { Pagina, CabeceraPagina, TituloSeccion } from '@/components/pagina'
import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export const metadata: Metadata = {
  title: 'Para asociaciones',
  description:
    'Para asociaciones: grupos de apoyo online moderados por vosotros, encuentros, ficha pública e informe de actividad.',
  alternates: { canonical: '/asociaciones/alta' },
}

const QUE = [
  {
    icono: Inbox,
    titulo: 'Os escriben',
    texto:
      'Cualquiera puede escribiros desde vuestra ficha con su alias, sin dar su nombre ni su correo. Os avisamos al móvil y por correo, y tenéis respuestas guardadas para contestar rápido.',
  },
  {
    icono: Newspaper,
    titulo: 'Publicáis y os siguen',
    texto:
      'Lo que publicáis (con imagen y enlaces) sale en el Feed de la comunidad, y a quien os sigue le llega al móvil. Una publicación se puede fijar en vuestra ficha.',
  },
  {
    icono: HandHeart,
    titulo: 'Voluntarios y socios',
    texto:
      'Marcad «Buscamos voluntarios» y lo verá en Inicio quien acompaña en vuestros temas. Y un botón «Colabora» lleva a vuestra página de socios o donaciones.',
  },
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
      'Ficha pública en Google con vuestro logo, grupos, encuentros y recursos; páginas por tema y provincia; os mostramos a quien busca apoyo en vuestros temas; cartel con QR, imagen para stories y botón para vuestra web.',
  },
  {
    icono: Users,
    titulo: 'Sabéis dónde hacéis falta',
    texto: 'Veis cuánta gente busca apoyo en cada uno de vuestros temas, solo en cifras y sin nombres, para decidir dónde crear un grupo.',
  },
  {
    icono: BarChart3,
    titulo: 'Informe para memorias',
    texto:
      'Visitas a vuestra ficha, clics a vuestra web, seguidores y mensajes; y cifras por meses de grupos y encuentros, sin nombres. Se guarda en PDF para la memoria anual o una subvención.',
  },
]

/**
 * Lo que se le enseña a una asociación antes de darse de alta. El botón lleva
 * al alta (pasando por el login si hace falta), o al panel si ya lo es.
 */
export default async function ParaAsociacionesPage() {
  const [user, todas] = await Promise.all([getUser(), asociacionesPublicas()])
  // Una ficha de verdad como ejemplo, mejor que una captura: siempre está al día.
  const ejemplo = [...todas].sort((a, b) => Number(Boolean(b.logo_url)) - Number(Boolean(a.logo_url)) || b.seguidores - a.seguidores)[0]
  let destino = '/auth/login?rol=asociacion'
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

        {ejemplo && (
          <section>
            <TituloSeccion descripcion="Así sale una asociación en el directorio. Pulsa para ver su ficha completa.">Un ejemplo</TituloSeccion>
            <div className="max-w-md">
              <TarjetaAsociacion a={ejemplo} />
            </div>
          </section>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <Link href={destino} className={cn(buttonVariants())}>
            {boton}
          </Link>
        </div>

        <section>
          <TituloSeccion>Cómo es el alta</TituloSeccion>
          <ol className="ml-5 list-decimal space-y-2 text-sm leading-relaxed text-muted-foreground">
            <li>
              Entráis con un correo de la entidad (por ejemplo, info@…). Esa es la cuenta de la asociación, aparte de las
              cuentas personales.
            </li>
            <li>Rellenáis nombre, nombre legal, contacto y temas (el CIF es opcional). Son cinco minutos.</li>
            <li>Lo revisamos a mano y os escribimos cuando esté aprobada. Desde ese momento podéis crear grupos y convocar encuentros.</li>
          </ol>
        </section>

        <section>
          <TituloSeccion>
            <ShieldCheck /> Lo que os pedimos
          </TituloSeccion>
          <ul className="ml-5 list-disc space-y-2 text-sm leading-relaxed text-muted-foreground">
            <li>Ser una entidad registrada.</li>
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
