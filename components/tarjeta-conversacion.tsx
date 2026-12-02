import Link from 'next/link'
import { PuntoSinLeer } from '@/components/etiqueta'

/**
 * Una conversación en una lista: quién, en qué estado, lo último que se dijo
 * y si hay algo sin leer. La misma en Chats (personas, equipo, grupos) y en
 * los chats de admin; antes eran cuatro tarjetas parecidas con su propio
 * código cada una.
 *
 * `min-w-0` y `truncate`: sin ellos la tarjeta crece con el último mensaje en
 * vez de recortarlo (802 px de ancho en un móvil de 390).
 */
export function TarjetaConversacion({
  href,
  titulo,
  junto,
  estado,
  sinLeer = false,
  linea,
  destacada = false,
  children,
}: {
  href: string
  titulo: React.ReactNode
  /** Al lado del título: una etiqueta, el papel, la ciudad. */
  junto?: React.ReactNode
  /** A la derecha: «Activa», «Pendiente», «Responder»… */
  estado?: React.ReactNode
  sinLeer?: boolean
  /** La línea de abajo: lo último que se dijo, o algo que lo sustituya. */
  linea?: React.ReactNode
  /** Fondo un poco distinto (el chat con el equipo). */
  destacada?: boolean
  children?: React.ReactNode
}) {
  return (
    <Link
      href={href}
      className={`flex min-w-0 flex-col rounded-xl border border-border p-4 transition-colors ${destacada ? 'bg-muted/30 hover:bg-muted/50' : 'hover:bg-muted/40'}`}
    >
      <div className="flex items-center justify-between gap-2">
        <p className="flex min-w-0 items-center gap-2 font-semibold">
          <span className="truncate">{titulo}</span>
          {junto}
        </p>
        {(estado || sinLeer) && (
          <span className="flex shrink-0 items-center gap-2 text-xs font-medium">
            {estado}
            {sinLeer && <PuntoSinLeer />}
          </span>
        )}
      </div>
      {linea && <div className="mt-0.5 truncate text-xs text-muted-foreground">{linea}</div>}
      {children}
    </Link>
  )
}
