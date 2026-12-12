import { cn } from '@/lib/utils'

/** La caja ámbar de «ojo con esto». Para un enlace con la misma pinta, la clase sola. */
export const CAJA_AVISO =
  'rounded-xl border border-amber-300/60 bg-amber-50/60 p-4 text-sm leading-relaxed dark:border-amber-800/60 dark:bg-amber-950/20'

/**
 * Un aviso con su título y, debajo, la explicación. Estaba escrito a mano en
 * cuatro pantallas con las mismas doce clases.
 */
export function Aviso({
  titulo,
  children,
  className,
  role,
}: {
  titulo: React.ReactNode
  children?: React.ReactNode
  className?: string
  role?: 'status' | 'note'
}) {
  return (
    <div role={role} className={cn(CAJA_AVISO, className)}>
      <p className="font-semibold">{titulo}</p>
      {children && <div className="mt-1 space-y-2 text-muted-foreground">{children}</div>}
    </div>
  )
}
