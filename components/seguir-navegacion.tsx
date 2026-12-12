'use client'

import { useEffect, useRef } from 'react'
import { usePathname } from 'next/navigation'
import { registrar, type Historial } from '@/lib/historial'

declare global {
  interface Window {
    __metooHistorial?: Historial
  }
}

/**
 * Va apuntando las pantallas por las que se pasa, para `EnlaceVolver`. No pinta
 * nada. Vive en la raíz: la pila se pierde al recargar, y entonces la flecha
 * usa su destino fijo.
 */
export function SeguirNavegacion() {
  const ruta = usePathname()
  const alVolver = useRef(false)

  useEffect(() => {
    const marcar = () => {
      alVolver.current = true
    }
    window.addEventListener('popstate', marcar)
    return () => window.removeEventListener('popstate', marcar)
  }, [])

  useEffect(() => {
    window.__metooHistorial = registrar(window.__metooHistorial ?? { pila: [] }, ruta, alVolver.current)
    alVolver.current = false
  }, [ruta])

  return null
}
