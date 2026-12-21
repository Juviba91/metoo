'use client'

import { useEffect } from 'react'

/**
 * Funde la pantalla de apertura cuando la app ya está hidratada (ver
 * `app-splash.tsx` y la regla `#app-splash` de globals.css). Si no hay
 * pantalla de apertura (navegación dentro de la app, páginas públicas), no
 * hace nada. Mejor `requestAnimationFrame` que quitarla en seco: deja pintar
 * una vez el contenido antes de empezar a fundir.
 */
export function QuitarSplash() {
  useEffect(() => {
    const el = document.getElementById('app-splash')
    if (!el) return
    const id = requestAnimationFrame(() => el.classList.add('listo'))
    return () => cancelAnimationFrame(id)
  }, [])
  return null
}
