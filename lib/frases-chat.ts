/**
 * Frases para el primer mensaje.
 *
 * Con la app abierta y gente en la lista, nadie escribía: el primer mensaje a
 * un desconocido es la barrera, y más en mitad de un diagnóstico o un duelo.
 * Se ofrecen unas frases de opción cerrada (CLAUDE.md: nada de pedir más
 * texto libre) que se pueden enviar tal cual o retocar antes.
 *
 * Son genéricas a propósito: valen para cualquier tema y no obligan a contar
 * nada que identifique.
 */
export const FRASES_APERTURA = [
  'Hola. Me acaban de dar la noticia y no sé muy bien por dónde empezar.',
  'Hola. Estoy pasando por algo parecido a lo que viviste y me vendría bien hablar con alguien que lo entienda.',
  'Hola. No sé muy bien qué preguntar; solo necesitaba hablar con alguien que haya pasado por esto.',
  'Hola. ¿Cómo fueron para ti los primeros días?',
  'Hola. ¿Te puedo hacer una pregunta práctica sobre el hospital?',
] as const

/** Para quien acompaña, al contestar por primera vez. */
export const FRASES_RESPUESTA = [
  'Hola, gracias por escribirme. Yo pasé por algo parecido y aquí estoy para lo que necesites.',
  'Hola. Siento mucho que estés pasando por esto. Cuéntame lo que quieras, sin prisa.',
  'Hola. Me alegra que hayas escrito. ¿Cómo estás hoy?',
] as const

/**
 * Quien acompaña abre la conversación. Sin presionar: la otra persona decide si
 * la acepta, y la frase tiene que dejarlo claro.
 */
export const FRASES_APERTURA_VOLUNTARIO = [
  'Hola. Yo pasé por algo parecido a lo tuyo. Si te apetece hablar, aquí estoy; y si no, no pasa nada.',
  'Hola. No tienes que contestar si no te apetece. Solo quería que supieras que hay alguien que lo ha vivido.',
  'Hola. Si en algún momento quieres hablar con alguien que ha pasado por esto, cuenta conmigo.',
] as const

/** Quien busca apoyo contesta a alguien que le ha escrito primero. */
export const FRASES_RESPUESTA_BUSCA = [
  'Hola, gracias por escribirme. Ahora mismo estoy pasando por algo parecido y me viene bien hablar.',
  'Hola. Gracias por acercarte. No sé muy bien por dónde empezar.',
  'Hola, gracias. ¿Cómo fueron para ti los primeros días?',
] as const

/** Quien escribe a una asociación (para saber de sus grupos o pedir orientación). */
export const FRASES_A_ASOCIACION = [
  'Hola. Me gustaría saber más sobre vuestros grupos.',
  'Hola. ¿Tenéis algún encuentro próximo?',
  'Hola. Estoy pasando por algo parecido y no sé muy bien por dónde empezar.',
] as const

/** La asociación contesta a quien le ha escrito. */
export const FRASES_DE_ASOCIACION = [
  'Hola, gracias por escribirnos. Cuéntanos qué necesitas y vemos cómo ayudarte.',
  'Hola. Tenemos un grupo de este tema en metoo; si quieres, te contamos cómo entrar.',
  'Hola. Gracias por escribir. ¿Cómo estás?',
] as const
