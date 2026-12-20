import { PaginaAsociacionesSeo, metadataSeo } from '@/components/pagina-asociaciones-seo'

type Props = { params: Promise<{ tema: string }> }

export async function generateMetadata({ params }: Props) {
  return metadataSeo(await params)
}

export default async function AsociacionesDeTemaPage({ params }: Props) {
  return PaginaAsociacionesSeo(await params)
}
