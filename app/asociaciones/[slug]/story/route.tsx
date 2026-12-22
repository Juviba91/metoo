/* eslint-disable @next/next/no-img-element -- satori (ImageResponse) solo entiende <img> */
import { ImageResponse } from 'next/og'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fichaParaImagen, logoParaImagen } from '@/lib/imagenes-asociacion'
import { inicialesDe } from '@/lib/asociaciones'
import QRCode from 'qrcode'
import { URL_SITIO } from '@/lib/sitio'

/** Si cambia el logo o el nombre, la imagen se rehace como mucho en una hora. */
export const revalidate = 3600

const ACCENT = '#d9a679'

/**
 * Una imagen vertical (1080×1920) para las stories de Instagram o el estado de
 * WhatsApp: su logo, su nombre, «Encuéntranos en metoo» y un QR a su ficha.
 * Se descarga desde el panel. Pública, como la ficha: no lleva nada que no
 * esté ya en ella.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const a = await fichaParaImagen(slug)
  if (!a) return new Response('No existe', { status: 404 })

  const enlace = `${URL_SITIO}/asociaciones/${slug}`
  const [marca, qr] = await Promise.all([
    readFile(join(process.cwd(), 'public', 'logo.png')),
    QRCode.toDataURL(`${enlace}?utm_source=story`, { errorCorrectionLevel: 'M', margin: 1, width: 420 }),
  ])
  const marcaSrc = `data:image/png;base64,${marca.toString('base64')}`
  const logo = logoParaImagen(a.logo_url)
  const iniciales = inicialesDe(a.nombre)
  const temas = a.temas.slice(0, 3).map((t) => `#${t.label}`)

  const imagen = new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'space-between',
          background: '#0a0a0a',
          color: '#fff',
          fontFamily: 'sans-serif',
          padding: '160px 90px 140px',
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          {logo ? (
            <img src={logo} width={300} height={300} alt="" style={{ borderRadius: '56px', background: '#fff', objectFit: 'contain' }} />
          ) : (
            <div
              style={{
                width: '300px',
                height: '300px',
                borderRadius: '56px',
                background: '#262626',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '120px',
                fontWeight: 700,
                color: ACCENT,
              }}
            >
              {iniciales || 'A'}
            </div>
          )}
          <div style={{ marginTop: '56px', fontSize: a.nombre.length > 30 ? '72px' : '92px', fontWeight: 700, textAlign: 'center', lineHeight: 1.1 }}>
            {a.nombre}
          </div>
          {temas.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '16px', marginTop: '40px' }}>
              {temas.map((t) => (
                <div key={t} style={{ fontSize: '38px', border: '2px solid #404040', borderRadius: '999px', padding: '10px 30px', color: '#e5e5e5' }}>
                  {t}
                </div>
              ))}
            </div>
          )}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <div style={{ fontSize: '64px', fontWeight: 700, textAlign: 'center' }}>Encuéntranos en metoo</div>
          <div style={{ fontSize: '38px', color: '#a3a3a3', marginTop: '20px', textAlign: 'center' }}>
            Escríbenos con un alias, sin dar tu nombre.
          </div>
          <img src={qr} width={420} height={420} alt="" style={{ marginTop: '56px', borderRadius: '24px' }} />
          <div style={{ fontSize: '34px', color: '#a3a3a3', marginTop: '28px' }}>{enlace.replace(/^https:\/\//, '')}</div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
          <img src={marcaSrc} width={72} height={72} alt="" style={{ borderRadius: '18px' }} />
          <div style={{ fontSize: '48px', fontWeight: 700 }}>metoo.</div>
        </div>
      </div>
    ),
    { width: 1080, height: 1920 },
  )
  // Que se descargue con un nombre reconocible al pulsar el enlace del panel.
  imagen.headers.set('Content-Disposition', `inline; filename="metoo-${slug}-story.png"`)
  return imagen
}
