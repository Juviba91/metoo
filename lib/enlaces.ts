/**
 * Trocea un texto en partes de texto y enlaces (solo https/http y «www.»).
 * Para las publicaciones de las asociaciones: las de las personas no llevan
 * enlaces clicables (anonimato y spam).
 */
export type Trozo = { texto: string; href?: string }

const URL_RE = /\b(?:https?:\/\/|www\.)[^\s<>"']+/gi

export function trocearEnlaces(texto: string): Trozo[] {
  const trozos: Trozo[] = []
  let ultimo = 0
  for (const m of texto.matchAll(URL_RE)) {
    let url = m[0]
    // Un punto, coma o paréntesis al final suele ser de la frase, no del enlace.
    const sobra = /[.,;:!?)\]]+$/.exec(url)?.[0] ?? ''
    if (sobra) url = url.slice(0, -sobra.length)
    const inicio = m.index ?? 0
    if (inicio > ultimo) trozos.push({ texto: texto.slice(ultimo, inicio) })
    trozos.push({ texto: url, href: /^www\./i.test(url) ? `https://${url}` : url })
    ultimo = inicio + url.length
  }
  if (ultimo < texto.length) trozos.push({ texto: texto.slice(ultimo) })
  return trozos
}
