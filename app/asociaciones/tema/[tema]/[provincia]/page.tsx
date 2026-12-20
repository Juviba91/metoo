import { PaginaAsociacionesSeo, metadataSeo } from '@/components/pagina-asociaciones-seo'

type Props = { params: Promise<{ tema: string; provincia: string }> }

export async function generateMetadata({ params }: Props) {
  return metadataSeo(await params)
}

export default async function AsociacionesDeTemaEnProvinciaPage({ params }: Props) {
  return PaginaAsociacionesSeo(await params)
}
