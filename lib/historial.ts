/**
 * Por dónde se ha ido navegando dentro de la app, para que la flecha de
 * «volver» lleve de verdad al sitio del que se viene (un panel, un chat, una
 * ficha) y no a uno fijo. Es solo la pila de rutas de esta pestaña: no se
 * guarda ni se envía a ninguna parte.
 */
export type Historial = { pila: string[] }

/** Pantallas a las que no se vuelve con la flecha: formularios ya enviados. */
const FORMULARIOS = /\/(nuevo|editar)(\/|$)|^\/onboarding|^\/asociaciones\/alta$/

/** Apunta una ruta nueva: se añade, o, si se llegó con el botón atrás, se quita la de arriba. */
export function registrar(h: Historial, ruta: string, alVolver: boolean): Historial {
  const pila = h.pila
  if (pila[pila.length - 1] === ruta) return h
  if (alVolver) {
    const i = pila.lastIndexOf(ruta)
    return { pila: i >= 0 ? pila.slice(0, i + 1) : [ruta] }
  }
  return { pila: [...pila, ruta].slice(-30) }
}

/**
 * La ruta a la que llevaría «atrás», si es un sitio al que tiene sentido
 * volver; si no (no hay anterior, o es un formulario que ya se envió), null y
 * se usa el destino fijo de cada pantalla.
 */
export function destinoAtras(h: Historial): string | null {
  const anterior = h.pila[h.pila.length - 2]
  if (!anterior || FORMULARIOS.test(anterior.split('?')[0])) return null
  return anterior
}
