import Link from 'next/link'
import { PenLine } from 'lucide-react'

/**
 * A quien acompaña y aún no ha escrito ninguna guía: la invitación, justo
 * encima de las guías de los demás. Hay 7 respuestas de una sola persona y es
 * lo único de la app que sirve sin esperar a nadie: lo que cuentas de lo que
 * viviste lo lee quien acaba de llegar y no sabe por dónde empezar.
 *
 * Una frase y un botón: se escribe pregunta a pregunta, no hay que redactar
 * nada largo. `tema` es el primero en el que acompaña, para que la página ya
 * llegue con él elegido.
 */
export function InvitarGuia({ tema }: { tema: string | null }) {
  return (
    <Link
      href={tema ? `/dashboard/guias?tema=${encodeURIComponent(tema)}` : '/dashboard/guias'}
      className="mb-4 flex items-start gap-3 rounded-xl border border-primary/25 bg-primary/5 p-4 transition-colors hover:bg-primary/10"
    >
      <PenLine className="mt-0.5 size-5 shrink-0 text-primary" />
      <span>
        <span className="block text-sm font-semibold">Cuenta lo práctico que viviste</span>
        <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">
          Dos minutos, una pregunta cada vez. Lo lee quien acaba de llegar y no sabe por dónde empezar. →
        </span>
      </span>
    </Link>
  )
}
