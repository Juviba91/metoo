/**
 * Encuentros con fecha y plazas (migración 20261213): lo que no depende de la
 * base. La base vuelve a comprobarlo; esto es para contestar antes.
 */
import type { Resultado } from '@/lib/mensajes'
import { deMadrid } from '@/lib/fechas'

export type Modalidad = 'presencial' | 'online'

export type DatosEncuentro = {
  organizacionId: string
  grupoId: string | null
  titulo: string
  descripcion: string | null
  empiezaEn: string
  duracion: number
  modalidad: Modalidad
  lugar: string
  plazas: number | null
}

function texto(v: unknown): string {
  return typeof v === 'string' ? v.trim() : ''
}

export function validarEncuentro(
  v: {
    organizacionId?: unknown
    grupoId?: unknown
    titulo?: unknown
    descripcion?: unknown
    fecha?: unknown
    hora?: unknown
    duracion?: unknown
    modalidad?: unknown
    lugar?: unknown
    plazas?: unknown
  },
  ahora = Date.now(),
): Resultado<DatosEncuentro> {
  const organizacionId = texto(v.organizacionId)
  const titulo = texto(v.titulo)
  const descripcion = texto(v.descripcion)
  const lugar = texto(v.lugar)
  if (!organizacionId) return { ok: false, error: 'Falta la asociación.' }
  if (titulo.length < 3) return { ok: false, error: 'Ponle un título.' }
  if (titulo.length > 120) return { ok: false, error: 'El título es demasiado largo (máximo 120).' }
  if (descripcion.length > 600) return { ok: false, error: 'La descripción es demasiado larga (máximo 600).' }

  const empiezaEn = deMadrid(texto(v.fecha), texto(v.hora))
  if (!empiezaEn) return { ok: false, error: 'Revisa la fecha y la hora.' }
  if (Date.parse(empiezaEn) < ahora) return { ok: false, error: 'La fecha tiene que ser futura.' }

  const duracion = Number(v.duracion) || 60
  if (duracion < 15 || duracion > 600) return { ok: false, error: 'La duración, entre 15 minutos y 10 horas.' }

  const modalidad = v.modalidad === 'online' ? 'online' : v.modalidad === 'presencial' ? 'presencial' : null
  if (!modalidad) return { ok: false, error: 'Elige si es presencial o por videollamada.' }

  if (lugar.length < 3) return { ok: false, error: modalidad === 'online' ? 'Pega el enlace de la videollamada.' : 'Escribe la dirección.' }
  if (lugar.length > 300) return { ok: false, error: 'El lugar es demasiado largo (máximo 300).' }
  if (modalidad === 'online' && !/^https:\/\//i.test(lugar)) {
    return { ok: false, error: 'El enlace de la videollamada tiene que empezar por https://' }
  }

  const plazasTexto = texto(String(v.plazas ?? ''))
  const plazas = plazasTexto ? Number(plazasTexto) : null
  if (plazas !== null && (!Number.isInteger(plazas) || plazas < 1 || plazas > 1000)) {
    return { ok: false, error: 'Las plazas, un número entre 1 y 1000 (o vacío si no hay límite).' }
  }

  return {
    ok: true,
    valor: {
      organizacionId,
      grupoId: texto(v.grupoId) || null,
      titulo,
      descripcion: descripcion || null,
      empiezaEn,
      duracion,
      modalidad,
      lugar,
      plazas,
    },
  }
}

/** «Quedan 3 plazas», «Completo», «Sin límite de plazas». */
export function textoPlazas(plazas: number | null, apuntados: number): string {
  if (plazas === null) return apuntados === 1 ? '1 persona apuntada' : `${apuntados} personas apuntadas`
  const libres = Math.max(plazas - apuntados, 0)
  if (libres === 0) return 'Completo'
  return libres === 1 ? 'Queda 1 plaza' : `Quedan ${libres} plazas`
}

export const MODALIDAD: Record<Modalidad, string> = { presencial: 'Presencial', online: 'Por videollamada' }

/** Si ya ha empezado: entonces no se apunta ni se desapunta nadie, ni se cancela. */
export function yaEmpezo(iso: string, ahora = Date.now()): boolean {
  return Date.parse(iso) < ahora
}
