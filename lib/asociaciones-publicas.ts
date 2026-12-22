import { cache } from 'react'
import { createClient } from '@/lib/supabase/server'
import type { AsociacionPublica } from '@/lib/asociaciones'

/**
 * Las columnas de siempre de la vista pública, y las que se fueron añadiendo
 * después. Si falla la consulta entera (una columna nueva que aún no está en
 * la base, un permiso mal puesto…), se repite con las de siempre: las
 * asociaciones tienen que seguir saliendo aunque les falte lo último, en vez
 * de desaparecer de la portada, del directorio y de Inicio sin avisar.
 */
export const COLUMNAS_BASICAS =
  'slug, nombre, nombre_legal, cif, web, email_contacto, descripcion, verificada_en, temas, grupos, recursos, encuentros'
export const COLUMNAS_COMPLETAS = `${COLUMNAS_BASICAS}, logo_url, provincia, modalidad, seguidores, busca_voluntarios, url_colabora, respuesta, fijada, respuesta_calculada`

/** Lo que falta en una fila de la consulta reducida, con valores neutros. */
export function completarAsociacion(fila: Partial<AsociacionPublica>): AsociacionPublica {
  return {
    logo_url: null,
    provincia: null,
    modalidad: null,
    seguidores: 0,
    busca_voluntarios: false,
    url_colabora: null,
    respuesta: null,
    fijada: null,
    respuesta_calculada: null,
    ...fila,
  } as AsociacionPublica
}

/**
 * Para la portada: las que tienen logo primero (una fila de iniciales no
 * convence a nadie), luego por nombre.
 */
export function ordenarParaPortada<T extends { nombre: string; logo_url?: string | null }>(filas: T[]): T[] {
  return [...filas].sort(
    (a, b) => Number(Boolean(b.logo_url)) - Number(Boolean(a.logo_url)) || a.nombre.localeCompare(b.nombre, 'es'),
  )
}

/**
 * Las asociaciones aprobadas, por la vista pública (se lee sin sesión). Si
 * falla, se anota y se repite con las columnas de siempre; si tampoco, lista
 * vacía en vez de romper la página.
 *
 * Con `cache`: en una misma petición la piden varias piezas (los metadatos y la
 * página, el directorio y sus filtros…) y cada una repetía la consulta.
 */
export const asociacionesPublicas = cache(async (): Promise<AsociacionPublica[]> => {
  const supabase = await createClient()
  const completa = await supabase.from('asociaciones_publicas').select(COLUMNAS_COMPLETAS).order('nombre')
  if (!completa.error) return (completa.data ?? []) as unknown as AsociacionPublica[]
  console.error('asociaciones_publicas failed:', completa.error.message)

  const basica = await supabase.from('asociaciones_publicas').select(COLUMNAS_BASICAS).order('nombre')
  if (basica.error) {
    console.error('asociaciones_publicas (columnas básicas) failed:', basica.error.message)
    return []
  }
  return ((basica.data ?? []) as unknown as Partial<AsociacionPublica>[]).map(completarAsociacion)
})

/** Una ficha por su slug. También con `cache`: `generateMetadata` y la página la piden las dos. */
export const asociacionPublica = cache(async (slug: string): Promise<AsociacionPublica | null> => {
  const supabase = await createClient()
  const completa = await supabase.from('asociaciones_publicas').select(COLUMNAS_COMPLETAS).eq('slug', slug).maybeSingle()
  if (!completa.error) return (completa.data as unknown as AsociacionPublica | null) ?? null
  console.error('asociaciones_publicas failed:', completa.error.message)

  const basica = await supabase.from('asociaciones_publicas').select(COLUMNAS_BASICAS).eq('slug', slug).maybeSingle()
  if (basica.error || !basica.data) {
    if (basica.error) console.error('asociaciones_publicas (columnas básicas) failed:', basica.error.message)
    return null
  }
  return completarAsociacion(basica.data as unknown as Partial<AsociacionPublica>)
})
