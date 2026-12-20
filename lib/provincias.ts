/**
 * Provincias de España, para la ficha de una asociación (de opción cerrada, como
 * todo lo que se añade a las fichas). Es dónde está la entidad, no ninguna
 * persona: no toca el anonimato de nadie.
 */
import { toSlug } from '@/lib/slug'

export const PROVINCIAS = [
  'A Coruña', 'Álava', 'Albacete', 'Alicante', 'Almería', 'Asturias', 'Ávila', 'Badajoz', 'Barcelona', 'Bizkaia',
  'Burgos', 'Cáceres', 'Cádiz', 'Cantabria', 'Castellón', 'Ceuta', 'Ciudad Real', 'Córdoba', 'Cuenca', 'Gipuzkoa',
  'Girona', 'Granada', 'Guadalajara', 'Huelva', 'Huesca', 'Illes Balears', 'Jaén', 'La Rioja', 'Las Palmas', 'León',
  'Lleida', 'Lugo', 'Madrid', 'Málaga', 'Melilla', 'Murcia', 'Navarra', 'Ourense', 'Palencia', 'Pontevedra',
  'Salamanca', 'Santa Cruz de Tenerife', 'Segovia', 'Sevilla', 'Soria', 'Tarragona', 'Teruel', 'Toledo', 'Valencia',
  'Valladolid', 'Zamora', 'Zaragoza',
] as const

export type Modalidad = 'presencial' | 'online' | 'ambas'

export const MODALIDADES: Record<Modalidad, string> = {
  presencial: 'Presencial',
  online: 'Online',
  ambas: 'Presencial y online',
}

export function provinciaValida(valor: unknown): string | null {
  return typeof valor === 'string' && (PROVINCIAS as readonly string[]).includes(valor) ? valor : null
}

export function modalidadValida(valor: unknown): Modalidad | null {
  return typeof valor === 'string' && valor in MODALIDADES ? (valor as Modalidad) : null
}

/** «A Coruña» → «a-coruna»: para las páginas por provincia. */
export function slugProvincia(provincia: string): string {
  return toSlug(provincia)
}

export function provinciaDeSlug(slug: string): string | null {
  return PROVINCIAS.find((p) => toSlug(p) === slug) ?? null
}
