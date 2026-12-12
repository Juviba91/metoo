import { cn } from '@/lib/utils'

/**
 * El error de un formulario o de un botón, igual en toda la app. Con
 * `role="alert"` para que un lector de pantalla lo diga al aparecer: antes unos
 * lo llevaban y otros no. Sin texto no pinta nada, así que se puede dejar
 * puesto: `<MensajeError>{error}</MensajeError>`.
 */
export function MensajeError({
  children,
  pequeno = false,
  className,
}: {
  children?: React.ReactNode
  /** Junto a un botón o en una tarjeta: texto pequeño. */
  pequeno?: boolean
  className?: string
}) {
  if (!children) return null
  return (
    <p role="alert" className={cn(pequeno ? 'text-xs' : 'text-sm', 'text-destructive', className)}>
      {children}
    </p>
  )
}

/**
 * Lo que sale después de una acción: «Guardado.» o el error. Antes había dos
 * estilos para lo que sale bien (gris en unos sitios, verde en otros).
 */
export function MensajeResultado({
  ok,
  children,
  pequeno = false,
  className,
}: {
  ok: boolean
  children?: React.ReactNode
  pequeno?: boolean
  className?: string
}) {
  if (!children) return null
  if (!ok) return <MensajeError pequeno={pequeno} className={className}>{children}</MensajeError>
  return (
    <p role="status" className={cn(pequeno ? 'text-xs' : 'text-sm', 'text-green-700 dark:text-green-400', className)}>
      {children}
    </p>
  )
}
