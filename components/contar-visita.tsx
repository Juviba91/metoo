'use client'

import { useEffect } from 'react'
import { contarVisita } from '@/app/asociaciones/actions'

/** Suma una visita a la ficha al abrirla (una vez por pestaña y ficha). */
export function ContarVisita({ slug }: { slug: string }) {
  useEffect(() => {
    const clave = `visita:${slug}`
    try {
      if (sessionStorage.getItem(clave)) return
      sessionStorage.setItem(clave, '1')
    } catch {
      // Sin almacenamiento (modo privado estricto): se cuenta igual.
    }
    void contarVisita(slug)
  }, [slug])
  return null
}
