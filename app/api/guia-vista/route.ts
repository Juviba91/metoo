import { NextResponse } from 'next/server'

/**
 * Marca en este dispositivo que la tarjeta «Antes de acompañar» ya se ha
 * enseñado. Es una ruta y no una server action a propósito: una acción que
 * toca cookies refresca el router, y la tarjeta desaparecería en el mismo
 * instante en que se pinta.
 *
 * NO toca `profiles.guia_voluntario_leida_en`: esa fecha es la constancia de
 * que la guía se leyó (nota legal I-6), y haberla visto no es haberla leído.
 */
export async function POST() {
  const res = new NextResponse(null, { status: 204 })
  res.cookies.set('metoo_guia_vista', '1', {
    maxAge: 60 * 60 * 24 * 365,
    path: '/',
    sameSite: 'lax',
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
  })
  return res
}
