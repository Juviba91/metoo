import { guardarSuscripcion } from '@/app/dashboard/ajustes/push-actions'

/**
 * Avisos al móvil (push), la parte que corre en el navegador. La comparten
 * Ajustes (`AvisosMovil`) y la invitación de Inicio (`OfrecerAvisos`): antes
 * estaba escrita solo en la primera y copiarla para la segunda era pedir que
 * un día dijeran cosas distintas.
 */
export type EstadoAvisos = 'cargando' | 'no-soportado' | 'ios-sin-instalar' | 'bloqueado' | 'activo' | 'inactivo'

export function claveAplicacion(base64: string): Uint8Array {
  const relleno = '='.repeat((4 - (base64.length % 4)) % 4)
  const b = atob((base64 + relleno).replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(b, (c) => c.charCodeAt(0))
}

/**
 * En qué estado están los avisos en ESTE dispositivo. En iPhone solo
 * funcionan con metoo añadida a la pantalla de inicio.
 */
export async function estadoDeLosAvisos(clave: string | undefined): Promise<EstadoAvisos> {
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent)
  const instalada =
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !clave) {
    return ios && !instalada ? 'ios-sin-instalar' : 'no-soportado'
  }
  if (Notification.permission === 'denied') return 'bloqueado'
  const reg = await navigator.serviceWorker.register('/sw.js')
  const sub = await reg.pushManager.getSubscription()
  return sub ? 'activo' : 'inactivo'
}

/** Pide permiso, suscribe este dispositivo y guarda la suscripción. */
export async function activarLosAvisos(clave: string): Promise<{ estado: EstadoAvisos; error?: string }> {
  try {
    const permiso = await Notification.requestPermission()
    if (permiso !== 'granted') return { estado: permiso === 'denied' ? 'bloqueado' : 'inactivo' }
    const reg = await navigator.serviceWorker.register('/sw.js')
    const sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: claveAplicacion(clave) as BufferSource,
    })
    const res = await guardarSuscripcion(sub.toJSON() as never)
    if (res.error) {
      await sub.unsubscribe()
      return { estado: 'inactivo', error: res.error }
    }
    return { estado: 'activo' }
  } catch {
    return { estado: 'inactivo', error: 'No se pudieron activar los avisos en este dispositivo.' }
  }
}
