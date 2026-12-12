import { Pagina } from '@/components/pagina'
import { EsqueletoCabecera, EsqueletoTarjetas } from '@/components/esqueleto'

/** /temas se abre con y sin sesión: solo el contenido, sin el marco de la app. */
export default function Loading() {
  return (
    <Pagina ancho="ancho">
      <EsqueletoCabecera />
      <EsqueletoTarjetas />
    </Pagina>
  )
}
