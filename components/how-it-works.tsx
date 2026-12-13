import { Info, Search, MessageCircle, Eye, ShieldCheck, Users, CalendarDays, AlertTriangle, EyeOff, FileText } from 'lucide-react'

import { TituloSeccion } from '@/components/pagina'

/**
 * Cómo funciona metoo, en cuatro puntos.
 *
 * Va en Mi perfil porque es la pantalla a la que se vuelve cuando uno tiene
 * dudas, y porque /guidelines son las normas (lo que se espera de ti), no las
 * instrucciones (cómo se usa esto). Son cosas distintas.
 */
const PUNTOS = [
  {
    icon: Search,
    titulo: 'Busca por lo que has vivido',
    texto:
      'En Inicio ves a personas que han pasado por lo mismo que tú. Filtra por hashtag para encontrar a quien encaje con tu situación.',
  },
  {
    icon: MessageCircle,
    titulo: 'Cualquiera puede dar el primer paso',
    texto:
      'Puede escribir primero quien busca apoyo o quien acompaña. La otra persona decide si acepta, y a partir de ahí habláis en privado. Si no quiere, no pasa nada: no se le insiste.',
  },
  {
    icon: Eye,
    titulo: 'Solo se ve lo que tú pones',
    texto:
      'Los demás ven tu nombre de usuario, tu ciudad, tus hashtags y lo que escribas en tu perfil. Tu nombre real y tu correo no se muestran nunca.',
  },
  {
    icon: ShieldCheck,
    titulo: 'Aquí nadie es profesional',
    texto:
      'Los voluntarios cuentan su experiencia, no dan diagnósticos. Puedes bloquear o reportar a cualquiera. En una emergencia, llama al 112.',
  },
]

/**
 * Lo mismo, para una cuenta de asociación: no busca ni acompaña, lleva grupos.
 * Pautas concretas de qué hace cada cosa y qué se espera de la entidad.
 */
const PUNTOS_ASOCIACION = [
  {
    icon: Users,
    titulo: 'Vuestros grupos, por tema',
    texto:
      'Creáis un grupo por tema y elegís cómo se entra: abierto, pidiendo entrar (lo aceptáis vosotros) o solo con enlace de invitación. Podéis fijar un aviso arriba, dejar un mensaje de bienvenida y lanzar encuestas.',
  },
  {
    icon: ShieldCheck,
    titulo: 'Moderáis vosotros',
    texto:
      'Podéis ocultar mensajes y sacar a alguien del grupo. El material que suban las personas queda pendiente hasta que lo reviséis. Entrad a los grupos con frecuencia: sin nadie moderando, un grupo se apaga.',
  },
  {
    icon: AlertTriangle,
    titulo: 'Si alguien está en riesgo',
    texto:
      'Si alguien escribe algo que suena a riesgo, os llega un correo con el aviso. Abrid el grupo enseguida. Si hay peligro inmediato, 112; para pensamientos de quitarse la vida, 024 (24 horas).',
  },
  {
    icon: EyeOff,
    titulo: 'Anonimato siempre',
    texto:
      'No pidáis nombre, foto ni datos que identifiquen a nadie, ni dentro ni fuera de metoo. Lo que se escribe en los grupos es confidencial. El informe de actividad sale sin nombres.',
  },
  {
    icon: CalendarDays,
    titulo: 'Encuentros con plazas',
    texto:
      'Convocad encuentros con fecha y plazas; la gente se apunta desde el grupo. Si cambia algo, cancelad el encuentro: se avisa a quien se había apuntado.',
  },
  {
    icon: FileText,
    titulo: 'Ficha pública e informe',
    texto:
      'Vuestra ficha en metoo es pública y se encuentra en Google: cuidad el nombre, la descripción y el correo de contacto. El informe de actividad, por meses y en PDF, sirve para la memoria o una subvención.',
  },
]

export function HowItWorks({ variante = 'persona' }: { variante?: 'persona' | 'asociacion' }) {
  const puntos = variante === 'asociacion' ? PUNTOS_ASOCIACION : PUNTOS
  return (
    <section>
      <TituloSeccion>
        <Info /> Cómo funciona metoo
      </TituloSeccion>
      <ul className="space-y-4">
        {puntos.map(({ icon: Icon, titulo, texto }) => (
          <li key={titulo} className="flex gap-3">
            <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
            <div>
              <p className="text-sm font-medium">{titulo}</p>
              <p className="mt-0.5 text-sm leading-relaxed text-muted-foreground">{texto}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
