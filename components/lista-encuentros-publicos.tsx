import Link from 'next/link'
import { cuandoEs } from '@/lib/fechas'
import { MODALIDAD, textoPlazas } from '@/lib/encuentros'
import type { EncuentroPublico } from '@/lib/encuentros-publicos'
import { URL_SITIO } from '@/lib/sitio'

/**
 * Encuentros para la página pública: con sesión, a la ficha del encuentro;
 * sin ella, a entrar y volver ahí. Lleva los datos de evento para Google
 * (sin dirección: solo la provincia).
 */
export function ListaEncuentrosPublicos({ encuentros }: { encuentros: EncuentroPublico[] }) {
  const eventos = JSON.stringify(
    encuentros.map((e) => ({
      '@context': 'https://schema.org',
      '@type': 'Event',
      name: e.titulo,
      startDate: e.empieza_en,
      eventStatus: 'https://schema.org/EventScheduled',
      eventAttendanceMode:
        e.modalidad === 'online' ? 'https://schema.org/OnlineEventAttendanceMode' : 'https://schema.org/OfflineEventAttendanceMode',
      location:
        e.modalidad === 'online'
          ? { '@type': 'VirtualLocation', url: `${URL_SITIO}/dashboard/encuentros/${e.id}` }
          : { '@type': 'Place', name: e.asociacion.provincia ?? 'España', address: { '@type': 'PostalAddress', addressRegion: e.asociacion.provincia ?? undefined, addressCountry: 'ES' } },
      organizer: { '@type': 'NGO', name: e.asociacion.nombre, url: `${URL_SITIO}/asociaciones/${e.asociacion.slug}` },
      isAccessibleForFree: true,
    })),
  ).replace(/</g, '\\u003c')

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: eventos }} />
      <ul className="space-y-3">
        {encuentros.map((e) => (
          <li key={e.id} className="rounded-xl border border-border p-4">
            <p className="font-semibold">{e.titulo}</p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {cuandoEs(e.empieza_en)} · {MODALIDAD[e.modalidad]}
              {e.modalidad === 'presencial' && e.asociacion.provincia ? ` en ${e.asociacion.provincia}` : ''} ·{' '}
              {textoPlazas(e.plazas, e.apuntados)}
            </p>
            <p className="mt-1 text-sm">
              <Link href={`/asociaciones/${e.asociacion.slug}`} className="underline">
                {e.asociacion.nombre}
              </Link>
              {e.temas.length > 0 && <span className="text-muted-foreground"> · {e.temas.map((t) => `#${t}`).join(' ')}</span>}
            </p>
            <Link
              href={`/auth/login?next=${encodeURIComponent(`/dashboard/encuentros/${e.id}`)}`}
              className="mt-2 inline-block text-sm font-medium text-primary underline-offset-2 hover:underline"
            >
              Ver y apuntarme →
            </Link>
          </li>
        ))}
      </ul>
    </>
  )
}
