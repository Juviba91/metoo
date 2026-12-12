import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { URL_SITIO } from '@/lib/sitio'
import { qrSvg } from '@/lib/qr'
import { asociacionPublica } from '@/lib/asociaciones-publicas'
import { Imprimir } from '@/components/imprimir'

export const metadata: Metadata = {
  title: 'Cartel',
  robots: { index: false, follow: false },
}

/**
 * Un cartel A4 con el QR a la ficha de la asociación, para la sede, el
 * hospital o un folleto. Donde está quien lo necesita, que no siempre busca en
 * Google. El QR lleva `utm_source=cartel` para saber cuántas visitas llegan así.
 */
export default async function CartelAsociacionPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const a = await asociacionPublica(slug)
  if (!a) notFound()

  const svg = await qrSvg(`${URL_SITIO}/asociaciones/${a.slug}?utm_source=cartel&utm_medium=qr`)
  const temas = a.temas.map((t) => t.label).join(' · ')

  return (
    <div className="min-h-screen bg-white text-black">
      <style>{`
        @page { size: A4; margin: 12mm; }
        @media print { .no-imprimir { display: none !important; } body { background: white; } }
      `}</style>

      <div className="no-imprimir mx-auto flex max-w-[190mm] items-center justify-between gap-3 px-4 py-4 text-sm">
        <p className="text-neutral-600">Cartel A4 de {a.nombre}.</p>
        <Imprimir />
      </div>

      <div className="mx-auto flex min-h-[260mm] max-w-[186mm] flex-col items-center justify-between px-6 py-10 text-center">
        <div>
          <p className="text-[14pt] uppercase tracking-widest text-neutral-500">{a.nombre}</p>
          <h1 className="mt-4 text-[34pt] font-bold leading-tight">No tienes por qué vivir esto sin nadie al lado.</h1>
          <p className="mx-auto mt-6 max-w-[140mm] text-[15pt] leading-snug text-neutral-700">
            En nuestros grupos de metoo hablas con personas que están viviendo lo mismo, sin dar tu nombre, y con
            nuestro equipo cerca.
          </p>
          {temas && <p className="mt-4 text-[12pt] text-neutral-600">{temas}</p>}
        </div>

        <div className="my-8">
          <div className="mx-auto size-[80mm]" dangerouslySetInnerHTML={{ __html: svg }} />
          <p className="mt-3 text-[11pt] text-neutral-600">metoonetwork.xyz/asociaciones/{a.slug}</p>
        </div>

        <div>
          <p className="text-[14pt] leading-snug">Gratis. Desde el móvil. Cuando lo necesites.</p>
          <p className="mt-8 text-[22pt] font-bold">metoo.</p>
          <p className="mt-2 text-[9pt] text-neutral-500">No es un servicio de urgencias: si estás en peligro, llama al 112.</p>
        </div>
      </div>
    </div>
  )
}
