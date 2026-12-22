import { ImageResponse } from 'next/og'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fichaParaImagen, logoParaImagen } from '@/lib/imagenes-asociacion'
import { inicialesDe } from '@/lib/asociaciones'

export const alt = 'Asociación en metoo'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'
/** Si cambia el logo o los temas, la tarjeta se rehace como mucho en una hora. */
export const revalidate = 3600

const ACCENT = '#d9a679'

/**
 * La tarjeta que sale al compartir la ficha: logo, nombre y temas. El logo
 * solo si es PNG o JPG (satori no pinta WebP); si no, las iniciales.
 */
export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const [a, marca] = await Promise.all([fichaParaImagen(slug), readFile(join(process.cwd(), 'public', 'logo.png'))])
  const marcaSrc = `data:image/png;base64,${marca.toString('base64')}`
  const nombre = a?.nombre ?? 'Asociación'
  const logo = logoParaImagen(a?.logo_url ?? null)
  const temas = (a?.temas ?? []).slice(0, 3).map((t) => `#${t.label}`)
  const linea = ['Asociación', a?.provincia].filter(Boolean).join(' · ')

  return new ImageResponse(
    (
      <div
        style={{
          background: '#0a0a0a',
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          fontFamily: 'sans-serif',
          padding: '72px 80px',
          color: '#ffffff',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '40px' }}>
          {logo ? (
            <img src={logo} width={180} height={180} alt="" style={{ borderRadius: '32px', background: '#ffffff', objectFit: 'contain' }} />
          ) : (
            <div
              style={{
                width: '180px',
                height: '180px',
                borderRadius: '32px',
                background: '#262626',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '72px',
                fontWeight: 700,
                color: ACCENT,
              }}
            >
              {inicialesDe(nombre) || 'A'}
            </div>
          )}
          <div style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
            <div style={{ fontSize: nombre.length > 40 ? '52px' : '68px', fontWeight: 700, lineHeight: 1.1 }}>{nombre}</div>
            <div style={{ fontSize: '30px', color: '#a3a3a3', marginTop: '16px' }}>{linea}</div>
          </div>
        </div>

        {temas.length > 0 && (
          <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
            {temas.map((t) => (
              <div key={t} style={{ fontSize: '30px', border: '2px solid #404040', borderRadius: '999px', padding: '8px 24px', color: '#e5e5e5' }}>
                {t}
              </div>
            ))}
          </div>
        )}

        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <img src={marcaSrc} width={56} height={56} alt="" style={{ borderRadius: '14px' }} />
          <div style={{ fontSize: '36px', fontWeight: 700 }}>metoo.</div>
          <div style={{ fontSize: '28px', color: '#a3a3a3', marginLeft: '12px' }}>Apoyo entre iguales</div>
        </div>
      </div>
    ),
    { ...size },
  )
}
