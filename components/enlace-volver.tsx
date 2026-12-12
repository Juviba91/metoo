'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { destinoAtras } from '@/lib/historial'

/**
 * El enlace de «volver». Si se viene de otra pantalla de la app, lleva ahí (como
 * el botón atrás); si no (se abrió directamente, se recargó, o se viene de un
 * formulario), al `href` de cada pantalla. Sigue siendo un enlace normal: con
 * Ctrl/Cmd o en otra pestaña va a `href`.
 */
export function EnlaceVolver({
  href,
  className,
  children,
  ...resto
}: {
  href: string
  className?: string
  children: React.ReactNode
  'aria-label'?: string
}) {
  const router = useRouter()

  return (
    <Link
      href={href}
      className={className}
      {...resto}
      onClick={(e) => {
        if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
        const historial = window.__metooHistorial
        if (historial && destinoAtras(historial)) {
          e.preventDefault()
          router.back()
        }
      }}
    >
      {children}
    </Link>
  )
}
