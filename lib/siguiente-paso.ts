/**
 * La tarjeta de arriba de Inicio: un saludo y UNA sola cosa que sugerimos hacer
 * ahora. Quien llega en un mal momento no tiene que elegir entre cinco
 * secciones, y el primer paso —el más difícil— se le pone delante.
 *
 * Sale la primera que se cumple, por este orden, y si ninguna, no sale nada
 * (Inicio empieza como siempre):
 *   1. Alguien te ha escrito y no has respondido.
 *   2. Tienes mensajes sin leer.
 *   3. Buscas apoyo, aún no has hablado con nadie y hay voluntarios en tu tema.
 *   4. Acompañas y alguien busca apoyo en tus temas y aún no habéis hablado.
 *   5. Hay un encuentro próximo de tu tema.
 *
 * Es solo presentación: nada de esto decide quién puede hablar con quién.
 */
export type EntradaSiguientePaso = {
  alias: string
  /** La primera solicitud que me han hecho y no he respondido. */
  solicitud: { alias: string } | null
  /** Mensajes sin leer en total. */
  sinLeer: number
  /** Busco apoyo en algún tema, y cuántos voluntarios hay (y de qué tema, el primero). */
  busca: { voluntarios: number; tema: string | null } | null
  /** Ya tengo alguna conversación abierta o pendiente (no rechazada). */
  yaHablo: boolean
  /** Acompaño y esta persona busca apoyo en mis temas y aún no hemos hablado. */
  buscadorSinHablar: { id: string; alias: string; tema: string | null } | null
  encuentro: { id: string; titulo: string; cuando: string } | null
}

export type SiguientePaso = {
  saludo: string
  frase: string
  apoyo: string | null
  boton: string
  href: string
}

export function siguientePaso(e: EntradaSiguientePaso): SiguientePaso | null {
  const saludo = `Hola, ${e.alias}`

  if (e.solicitud) {
    return {
      saludo,
      frase: `${e.solicitud.alias} te ha escrito`,
      apoyo: 'Puedes aceptar y responder, o rechazar sin dar explicaciones: quien escribió no verá el rechazo.',
      boton: 'Ver el mensaje',
      href: '#te-han-escrito',
    }
  }

  if (e.sinLeer > 0) {
    return {
      saludo,
      frase: e.sinLeer === 1 ? 'Tienes un mensaje sin leer' : `Tienes ${e.sinLeer} mensajes sin leer`,
      apoyo: null,
      boton: 'Abrir los chats',
      href: '/dashboard/chats',
    }
  }

  if (e.busca && e.busca.voluntarios > 0 && !e.yaHablo) {
    const n = e.busca.voluntarios
    const quien = n === 1 ? 'Hay una persona que ha vivido' : `Hay ${n} personas que han vivido`
    return {
      saludo,
      frase: '¿Quieres hablar con alguien?',
      apoyo: `${quien} ${e.busca.tema ? `#${e.busca.tema}` : 'lo mismo que tú'} y está disponible. Con un «hola» basta, sin contar nada que no quieras.`,
      boton: 'Ver quién es',
      href: '#lista-seeker',
    }
  }

  if (e.buscadorSinHablar) {
    const b = e.buscadorSinHablar
    return {
      saludo,
      frase: 'Alguien busca apoyo en tu tema',
      apoyo: `${b.alias} busca apoyo${b.tema ? ` en #${b.tema}` : ''} y aún no habéis hablado. Escribirle primero también vale.`,
      boton: `Ver a ${b.alias}`,
      href: `/dashboard/perfil/${b.id}`,
    }
  }

  if (e.encuentro) {
    return {
      saludo,
      frase: 'Hay un encuentro de tu tema',
      apoyo: `${e.encuentro.titulo} · ${e.encuentro.cuando}`,
      boton: 'Ver el encuentro',
      href: `/dashboard/encuentros/${e.encuentro.id}`,
    }
  }

  return null
}
