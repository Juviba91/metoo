/* eslint-disable @next/next/no-img-element -- satori (ImageResponse) solo entiende <img> */
import { ImageResponse } from 'next/og'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tamanoSplash } from '@/lib/pwa-splash'

/**
 * La imagen de arranque de la app instalada en iPhone (ver `lib/pwa-splash.ts`):
 * el logo centrado sobre el fondo de la app. Se pide por tamaño exacto de
 * pantalla, p. ej. /apple-splash/1179x2556; los que no están en la lista dan 404.
 * ImageResponse la manda como `immutable` con un año de caché.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ size: string }> }) {
  const t = tamanoSplash((await params).size.replace(/\.png$/, ''))
  if (!t) return new Response('No existe', { status: 404 })

  const logo = await readFile(join(process.cwd(), 'public', 'logo.png'))
  const src = `data:image/png;base64,${logo.toString('base64')}`
  // Mismo aspecto que la pantalla de apertura de dentro de la app: 22 % de radio.
  const lado = Math.round(Math.min(t.ancho, t.alto) * 0.22)

  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#ffffff' }}>
        <img src={src} width={lado} height={lado} alt="" style={{ borderRadius: '22%' }} />
      </div>
    ),
    { width: t.ancho, height: t.alto },
  )
}
