'use client'

import { useEffect, useState } from 'react'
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
  etiqueta,
  ...resto
}: {
  href: string
  className?: string
  children: React.ReactNode
  /**
   * El texto junto a la flecha («Inicio», «Perfil»…): es el de `href`. Si la
   * flecha va a ir por el historial a otro sitio, pasa a decir «Volver», para no
   * prometer un destino que no es.
   */
  etiqueta?: React.ReactNode
  'aria-label'?: string
}) {
  const router = useRouter()
  const [porHistorial, setPorHistorial] = useState(false)

  useEffect(() => {
    // Un tic después: la ruta nueva la apunta `SeguirNavegacion`, en la raíz, y
    // sus efectos corren después que los de esta pantalla.
    const t = setTimeout(() => {
      const h = window.__metooHistorial
      setPorHistorial(Boolean(h && destinoAtras(h)))
    }, 0)
    return () => clearTimeout(t)
  }, [href])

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
      {etiqueta !== undefined && <> {porHistorial ? 'Volver' : etiqueta}</>}
    </Link>
  )
}
